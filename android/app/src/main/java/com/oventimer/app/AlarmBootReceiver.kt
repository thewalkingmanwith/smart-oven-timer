package com.oventimer.app

import android.app.ActivityOptions
import android.app.AlarmManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.os.Build

class AlarmBootReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent?) {
    val action = intent?.action ?: return

    if (
      action != Intent.ACTION_BOOT_COMPLETED &&
      action != Intent.ACTION_LOCKED_BOOT_COMPLETED &&
      action != Intent.ACTION_MY_PACKAGE_REPLACED
    ) {
      return
    }

    val alarmManager = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
    val now = System.currentTimeMillis()

    AlarmAlertBridge.getScheduledAlerts(context).forEach { payload ->
      if (payload.triggerAtMs <= now) {
        return@forEach
      }

      val pendingIntent = AlarmAlertBridge.createTriggerPendingIntent(context, payload)

      try {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
          val showIntent = PendingIntent.getActivity(
            context,
            9000,
            (context.packageManager.getLaunchIntentForPackage(context.packageName)
              ?: Intent(context, MainActivity::class.java)).apply {
              flags =
                Intent.FLAG_ACTIVITY_NEW_TASK or
                  Intent.FLAG_ACTIVITY_SINGLE_TOP or
                  Intent.FLAG_ACTIVITY_CLEAR_TOP
            },
            PendingIntent.FLAG_UPDATE_CURRENT or AlarmAlertBridge.pendingIntentImmutableFlag(),
            pendingIntentActivityOptions(),
          )
          alarmManager.setAlarmClock(
            AlarmManager.AlarmClockInfo(payload.triggerAtMs, showIntent),
            pendingIntent,
          )
        } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S && !alarmManager.canScheduleExactAlarms()) {
          alarmManager.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, payload.triggerAtMs, pendingIntent)
        } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
          alarmManager.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, payload.triggerAtMs, pendingIntent)
        } else {
          alarmManager.setExact(AlarmManager.RTC_WAKEUP, payload.triggerAtMs, pendingIntent)
        }
      } catch (_: SecurityException) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
          alarmManager.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, payload.triggerAtMs, pendingIntent)
        } else {
          alarmManager.set(AlarmManager.RTC_WAKEUP, payload.triggerAtMs, pendingIntent)
        }
      }
    }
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
}
