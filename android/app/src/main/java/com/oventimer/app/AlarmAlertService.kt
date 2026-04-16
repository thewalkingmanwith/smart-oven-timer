package com.oventimer.app

import android.app.ActivityOptions
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.graphics.drawable.GradientDrawable
import android.media.Ringtone
import android.media.RingtoneManager
import android.os.Build
import android.os.IBinder
import android.os.PowerManager
import android.provider.Settings
import android.util.Log
import android.view.Gravity
import android.view.LayoutInflater
import android.view.View
import android.view.WindowManager
import android.widget.Button
import android.widget.TextView
import androidx.core.app.NotificationManagerCompat
import androidx.core.app.NotificationCompat
import androidx.core.app.ServiceCompat

class AlarmAlertService : Service() {
  private var alarmOverlayView: View? = null
  private var ringtone: Ringtone? = null
  private var wakeLock: PowerManager.WakeLock? = null

  override fun onCreate() {
    super.onCreate()
    ensureChannel()
    Log.i(TAG, "Alarm service created")
  }

  override fun onBind(intent: Intent?): IBinder? = null

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    Log.i(TAG, "onStartCommand action=${intent?.action} startId=$startId")
    return when (intent?.action) {
      AlarmAlertConstants.ACTION_STOP -> {
        stopActiveAlert(intent.getStringExtra(AlarmAlertConstants.EXTRA_TYPE))
        START_NOT_STICKY
      }
      AlarmAlertConstants.ACTION_START -> {
        val payload = AlarmAlertPayload.fromIntent(intent)
        if (payload != null) {
          startAlert(payload)
        }
        START_STICKY
      }
      else -> START_NOT_STICKY
    }
  }

  override fun onDestroy() {
    dismissOverlay()
    stopPlayback()
    releaseWakeLock()
    super.onDestroy()
  }

  private fun startAlert(payload: AlarmAlertPayload) {
    Log.i(TAG, "Starting alert type=${payload.type} title=${payload.title}")
    stopPlayback()
    AlarmAlertBridge.saveActiveAlert(this, payload)

    val notification = buildNotification(payload)

    ServiceCompat.startForeground(
      this,
      NOTIFICATION_ID,
      notification,
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
        ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK
      } else {
        0
      },
    )

    NotificationManagerCompat.from(this).notify(NOTIFICATION_ID, notification)
    Log.i(TAG, "Foreground notification published for type=${payload.type}")
    wakeScreen()
    showOverlay(payload)

    if (payload.playSound) {
      val ringtoneUri = AlarmAlertBridge.defaultSoundUri(payload.severity)
      ringtone = RingtoneManager.getRingtone(applicationContext, ringtoneUri)?.apply {
        audioAttributes = AlarmAlertBridge.audioAttributesForSeverity(payload.severity)
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
          isLooping = true
        }
        play()
      }
      Log.i(TAG, "Ringtone playback requested for type=${payload.type}")
    }

    AlarmAlertBridge.vibrate(this, payload.vibrate)
    AlarmAlertBridge.emitTriggered(payload)
  }

  private fun stopActiveAlert(type: String?) {
    Log.i(TAG, "Stopping alert type=$type")
    dismissOverlay()
    stopPlayback()
    releaseWakeLock()
    AlarmAlertBridge.clearActiveAlert(this)
    AlarmAlertBridge.emitStopped(type)
    stopForeground(STOP_FOREGROUND_REMOVE)
    stopSelf()
  }

  private fun stopPlayback() {
    ringtone?.stop()
    ringtone = null
    AlarmAlertBridge.stopVibration(this)
  }

  private fun showOverlay(payload: AlarmAlertPayload) {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M && !Settings.canDrawOverlays(this)) {
      Log.w(TAG, "Overlay permission is not granted; skipping overlay")
      return
    }

    dismissOverlay()

    val isAlarm = payload.severity == AlarmAlertConstants.SEVERITY_ALARM
    val overlayView = LayoutInflater.from(this).inflate(R.layout.view_alarm_overlay, null)
    overlayView.findViewById<TextView>(R.id.alarmOverlayBadge).apply {
      text =
        if (isAlarm) {
          getString(R.string.alarm_badge_alarm)
        } else {
          getString(R.string.alarm_badge_warning)
        }
      setBackgroundResource(
        if (isAlarm) R.drawable.alarm_badge_alarm_bg else R.drawable.alarm_badge_warning_bg
      )
    }
    overlayView.findViewById<TextView>(R.id.alarmOverlayVisualIcon).apply {
      text =
        if (isAlarm) {
          getString(R.string.alarm_visual_complete)
        } else {
          getString(R.string.alarm_visual_warning)
        }
      setBackgroundResource(
        if (isAlarm) R.drawable.alarm_icon_alarm_bg else R.drawable.alarm_icon_warning_bg
      )
    }
    overlayView.findViewById<TextView>(R.id.alarmOverlayHeadline).text =
      if (isAlarm) {
        getString(R.string.alarm_hint_complete)
      } else {
        getString(R.string.alarm_hint_warning)
      }
    overlayView.findViewById<android.view.View>(R.id.alarmOverlayCard).setBackgroundResource(
      if (isAlarm) R.drawable.alarm_card_alarm_bg else R.drawable.alarm_card_warning_bg
    )
    overlayView.findViewById<TextView>(R.id.alarmOverlayBadge).text =
      if (isAlarm) {
        getString(R.string.alarm_badge_alarm)
      } else {
        getString(R.string.alarm_badge_warning)
      }
    overlayView.findViewById<TextView>(R.id.alarmOverlayTitle).text =
      payload.title.ifBlank { getString(R.string.app_name) }
    overlayView.findViewById<TextView>(R.id.alarmOverlayBody).text =
      payload.body.ifBlank { getString(R.string.alarm_default_message) }
    overlayView.findViewById<Button>(R.id.alarmOverlayStopButton).apply {
      setBackgroundResource(
        if (isAlarm) R.drawable.alarm_primary_alarm_bg else R.drawable.alarm_primary_warning_bg
      )
      (background.mutate() as? GradientDrawable)?.cornerRadius =
        resources.getDimension(R.dimen.alarm_button_radius)
    }
    overlayView.findViewById<Button>(R.id.alarmOverlayStopButton).setOnClickListener {
      stopActiveAlert(payload.type)
    }
    overlayView.findViewById<Button>(R.id.alarmOverlayOpenAppButton).setOnClickListener {
      packageManager.getLaunchIntentForPackage(packageName)?.let { launchIntent ->
        launchIntent.flags =
          Intent.FLAG_ACTIVITY_NEW_TASK or
            Intent.FLAG_ACTIVITY_SINGLE_TOP or
            Intent.FLAG_ACTIVITY_CLEAR_TOP
        startActivity(launchIntent)
      }
      stopActiveAlert(payload.type)
    }

    val params = WindowManager.LayoutParams(
      WindowManager.LayoutParams.MATCH_PARENT,
      WindowManager.LayoutParams.WRAP_CONTENT,
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
        WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY
      } else {
        @Suppress("DEPRECATION")
        WindowManager.LayoutParams.TYPE_SYSTEM_ALERT
      },
      WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN or
        WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON or
        WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON,
      android.graphics.PixelFormat.TRANSLUCENT,
    ).apply {
      gravity = Gravity.TOP or Gravity.CENTER_HORIZONTAL
      y = 72
    }

    runCatching {
      val windowManager = getSystemService(Context.WINDOW_SERVICE) as WindowManager
      windowManager.addView(overlayView, params)
      alarmOverlayView = overlayView
      Log.i(TAG, "Alarm overlay shown for type=${payload.type}")
    }.onFailure { error ->
      Log.e(TAG, "Failed to show alarm overlay for type=${payload.type}", error)
    }
  }

  private fun dismissOverlay() {
    val overlayView = alarmOverlayView ?: return
    runCatching {
      val windowManager = getSystemService(Context.WINDOW_SERVICE) as WindowManager
      windowManager.removeView(overlayView)
      Log.i(TAG, "Alarm overlay dismissed")
    }.onFailure {
      Log.w(TAG, "Alarm overlay dismiss skipped", it)
    }
    alarmOverlayView = null
  }

  private fun wakeScreen() {
    val powerManager = getSystemService(Context.POWER_SERVICE) as? PowerManager ?: return
    if (wakeLock?.isHeld == true) {
      return
    }

    @Suppress("DEPRECATION")
    wakeLock = powerManager.newWakeLock(
      PowerManager.SCREEN_BRIGHT_WAKE_LOCK or
        PowerManager.ACQUIRE_CAUSES_WAKEUP or
        PowerManager.ON_AFTER_RELEASE,
      "$packageName:alarmWakeLock",
    ).apply {
      acquire(10_000)
    }

    Log.i(TAG, "Wake lock acquired for alarm")
  }

  private fun releaseWakeLock() {
    runCatching {
      if (wakeLock?.isHeld == true) {
        wakeLock?.release()
      }
    }
    wakeLock = null
  }

  private fun buildNotification(payload: AlarmAlertPayload): Notification {
    val launchIntent = packageManager.getLaunchIntentForPackage(packageName)?.apply {
      flags = Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP
      putExtra(AlarmAlertConstants.EXTRA_TYPE, payload.type)
    }

    val fullScreenIntent = payload.toIntent(
      Intent(this, AlarmAlertActivity::class.java).apply {
        flags =
          Intent.FLAG_ACTIVITY_NEW_TASK or
            Intent.FLAG_ACTIVITY_SINGLE_TOP or
            Intent.FLAG_ACTIVITY_CLEAR_TOP
      }
    )

    val fullScreenPendingIntent = PendingIntent.getActivity(
      this,
      AlarmAlertBridge.requestCodeForType(payload.type) + 100,
      fullScreenIntent,
      PendingIntent.FLAG_UPDATE_CURRENT or AlarmAlertBridge.pendingIntentImmutableFlag(),
      pendingIntentActivityOptions(),
    )

    val contentIntent = launchIntent?.let {
      PendingIntent.getActivity(
        this,
        0,
        it,
        PendingIntent.FLAG_UPDATE_CURRENT or AlarmAlertBridge.pendingIntentImmutableFlag(),
        pendingIntentActivityOptions(),
      )
    }

    val stopIntent = payload.toIntent(
      Intent(this, AlarmAlertService::class.java).apply {
        action = AlarmAlertConstants.ACTION_STOP
      }
    )

    val stopPendingIntent = PendingIntent.getService(
      this,
      AlarmAlertBridge.requestCodeForType(payload.type) + 50,
      stopIntent,
      PendingIntent.FLAG_UPDATE_CURRENT or AlarmAlertBridge.pendingIntentImmutableFlag(),
    )

    val builder = NotificationCompat.Builder(this, CHANNEL_ID)
      .setSmallIcon(R.mipmap.ic_launcher)
      .setContentTitle(payload.title.ifBlank { getString(R.string.app_name) })
      .setContentText(payload.body.ifBlank { getString(R.string.app_name) })
      .setPriority(NotificationCompat.PRIORITY_MAX)
      .setCategory(NotificationCompat.CATEGORY_ALARM)
      .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
      .setAutoCancel(false)
      .setOngoing(true)
      .setOnlyAlertOnce(false)
      .setDefaults(if (payload.playSound || payload.vibrate) Notification.DEFAULT_ALL else 0)
      .setSilent(!payload.playSound && !payload.vibrate)
      .setSound(if (payload.playSound) AlarmAlertBridge.defaultSoundUri(payload.severity) else null)
      .setVibrate(if (payload.vibrate) longArrayOf(0, 400, 250, 400) else longArrayOf(0))
      .setFullScreenIntent(fullScreenPendingIntent, true)
      .addAction(
        0,
        "Durdur",
        stopPendingIntent,
      )
      .setStyle(
        NotificationCompat.BigTextStyle()
          .bigText(payload.body.ifBlank { getString(R.string.app_name) })
      )

    if (contentIntent != null) {
      builder.setContentIntent(contentIntent)
    }

    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
      builder.setForegroundServiceBehavior(NotificationCompat.FOREGROUND_SERVICE_IMMEDIATE)
    }

    return builder.build()
  }

  private fun ensureChannel() {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) {
      return
    }

    val notificationManager = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
    val channel = NotificationChannel(
      CHANNEL_ID,
      "Cooking alerts",
      NotificationManager.IMPORTANCE_MAX,
    ).apply {
      description = "Persistent cooking alarms and warnings."
      lockscreenVisibility = Notification.VISIBILITY_PUBLIC
      setSound(null, null)
      enableVibration(true)
      vibrationPattern = longArrayOf(0, 400, 250, 400)
    }

    notificationManager.createNotificationChannel(channel)
  }

  private fun pendingIntentActivityOptions() =
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
      ActivityOptions.makeBasic().apply {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.BAKLAVA) {
          pendingIntentCreatorBackgroundActivityStartMode =
            ActivityOptions.MODE_BACKGROUND_ACTIVITY_START_ALLOW_ALWAYS
        } else {
          pendingIntentCreatorBackgroundActivityStartMode =
            ActivityOptions.MODE_BACKGROUND_ACTIVITY_START_ALLOWED
        }
      }.toBundle()
    } else {
      null
    }

  companion object {
    private const val TAG = "OvenAlarmService"
    private const val CHANNEL_ID = "persistent-cooking-alerts"
    private const val NOTIFICATION_ID = 6021
  }
}
