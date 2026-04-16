package com.oventimer.app

import android.app.KeyguardManager
import android.content.Context
import android.content.Intent
import android.graphics.drawable.GradientDrawable
import android.os.Build
import android.os.Bundle
import android.util.Log
import android.view.WindowManager
import android.widget.Button
import android.widget.TextView
import androidx.appcompat.app.AppCompatActivity

class AlarmAlertActivity : AppCompatActivity() {
  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    Log.i(TAG, "Alarm activity created")
    configureWindow()
    setContentView(R.layout.activity_alarm_alert)
    bindPayload(intent)
    bindActions()
  }

  override fun onNewIntent(intent: Intent) {
    super.onNewIntent(intent)
    setIntent(intent)
    Log.i(TAG, "Alarm activity new intent received")
    bindPayload(intent)
  }

  override fun onResume() {
    super.onResume()
    if (AlarmAlertBridge.getActiveAlert(this) == null) {
      finish()
    }
  }

  private fun configureWindow() {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O_MR1) {
      setShowWhenLocked(true)
      setTurnScreenOn(true)
      val keyguardManager = getSystemService(Context.KEYGUARD_SERVICE) as? KeyguardManager
      keyguardManager?.requestDismissKeyguard(this, null)
    } else {
      @Suppress("DEPRECATION")
      window.addFlags(
        WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED or
          WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON or
          WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON or
          WindowManager.LayoutParams.FLAG_DISMISS_KEYGUARD,
      )
    }
  }

  private fun bindPayload(intent: Intent?) {
    val payload = AlarmAlertPayload.fromIntent(intent) ?: AlarmAlertBridge.getActiveAlert(this)
    Log.i(TAG, "Binding payload type=${payload?.type}")

    val isAlarm = payload?.severity == AlarmAlertConstants.SEVERITY_ALARM
    val badgeView = findViewById<TextView>(R.id.alarmBadge)
    val iconView = findViewById<TextView>(R.id.alarmVisualIcon)
    val headlineView = findViewById<TextView>(R.id.alarmHeadline)
    val cardView = findViewById<android.view.View>(R.id.alarmCard)
    val stopButton = findViewById<Button>(R.id.stopAlarmButton)

    badgeView.text =
      if (isAlarm) {
        getString(R.string.alarm_badge_alarm)
      } else {
        getString(R.string.alarm_badge_warning)
      }
    badgeView.setBackgroundResource(
      if (isAlarm) R.drawable.alarm_badge_alarm_bg else R.drawable.alarm_badge_warning_bg
    )

    iconView.text =
      if (isAlarm) {
        getString(R.string.alarm_visual_complete)
      } else {
        getString(R.string.alarm_visual_warning)
      }
    iconView.setBackgroundResource(
      if (isAlarm) R.drawable.alarm_icon_alarm_bg else R.drawable.alarm_icon_warning_bg
    )

    headlineView.text =
      if (isAlarm) {
        getString(R.string.alarm_hint_complete)
      } else {
        getString(R.string.alarm_hint_warning)
      }

    findViewById<TextView>(R.id.alarmTitle).text =
      payload?.title?.ifBlank { getString(R.string.app_name) } ?: getString(R.string.app_name)
    findViewById<TextView>(R.id.alarmBody).text =
      payload?.body?.ifBlank { getString(R.string.alarm_default_message) } ?: getString(R.string.alarm_default_message)

    cardView.setBackgroundResource(
      if (isAlarm) R.drawable.alarm_card_alarm_bg else R.drawable.alarm_card_warning_bg
    )
    stopButton.setBackgroundResource(
      if (isAlarm) R.drawable.alarm_primary_alarm_bg else R.drawable.alarm_primary_warning_bg
    )
    (stopButton.background.mutate() as? GradientDrawable)?.cornerRadius =
      resources.getDimension(R.dimen.alarm_button_radius)
  }

  private fun bindActions() {
    findViewById<Button>(R.id.stopAlarmButton).setOnClickListener {
      stopAlertAndFinish()
    }

    findViewById<Button>(R.id.openAppButton).setOnClickListener {
      packageManager.getLaunchIntentForPackage(packageName)?.let { launchIntent ->
        launchIntent.flags = Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP
        startActivity(launchIntent)
      }
      finish()
    }
  }

  private fun stopAlertAndFinish() {
    startService(
      Intent(this, AlarmAlertService::class.java).apply {
        action = AlarmAlertConstants.ACTION_STOP
        putExtra(
          AlarmAlertConstants.EXTRA_TYPE,
          AlarmAlertBridge.getActiveAlert(this@AlarmAlertActivity)?.type
            ?: AlarmAlertPayload.fromIntent(intent)?.type,
        )
      }
    )
    finish()
  }

  companion object {
    private const val TAG = "OvenAlarmActivity"
  }
}
