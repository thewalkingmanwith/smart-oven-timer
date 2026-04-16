package com.oventimer.app

import android.app.ActivityOptions
import android.app.AlarmManager
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.PowerManager
import android.provider.Settings
import android.util.Log
import androidx.core.app.NotificationManagerCompat
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.ReadableArray
import com.facebook.react.bridge.ReadableMap

class AlarmAlertModule(private val reactContext: ReactApplicationContext) : ReactContextBaseJavaModule(reactContext) {
  init {
    AlarmAlertBridge.attachReactContext(reactContext)
  }

  override fun getName(): String = "AlarmAlertModule"

  @ReactMethod
  fun scheduleAlerts(alerts: ReadableArray, promise: Promise) {
    try {
      val alarmManager = reactContext.getSystemService(Context.ALARM_SERVICE) as AlarmManager

      for (index in 0 until alerts.size()) {
        val item = alerts.getMap(index) ?: continue
        val payload = payloadFromMap(item) ?: continue

        AlarmAlertBridge.cancelScheduledAlert(reactContext, payload.type)
        AlarmAlertBridge.saveScheduledAlert(reactContext, payload)

        val pendingIntent = AlarmAlertBridge.createTriggerPendingIntent(reactContext, payload)
        scheduleExactAlarm(alarmManager, payload.triggerAtMs, pendingIntent)
        Log.i(
          TAG,
          "Scheduled alert type=${payload.type} triggerAtMs=${payload.triggerAtMs} now=${System.currentTimeMillis()}",
        )
      }

      promise.resolve(null)
    } catch (error: Exception) {
      promise.reject("ALARM_ALERT_SCHEDULE_FAILED", error)
    }
  }

  @ReactMethod
  fun cancelScheduledAlerts(promise: Promise) {
    try {
      AlarmAlertBridge.cancelAllScheduledAlerts(reactContext)
      promise.resolve(null)
    } catch (error: Exception) {
      promise.reject("ALARM_ALERT_CANCEL_FAILED", error)
    }
  }

  @ReactMethod
  fun stopActiveAlert(promise: Promise) {
    try {
      reactContext.startService(
        Intent(reactContext, AlarmAlertService::class.java).apply {
          action = AlarmAlertConstants.ACTION_STOP
          putExtra(
            AlarmAlertConstants.EXTRA_TYPE,
            AlarmAlertBridge.getActiveAlert(reactContext)?.type
          )
        }
      )
      promise.resolve(null)
    } catch (error: Exception) {
      promise.reject("ALARM_ALERT_STOP_FAILED", error)
    }
  }

  @ReactMethod
  fun getActiveAlert(promise: Promise) {
    val activeAlert = AlarmAlertBridge.getActiveAlert(reactContext)
    promise.resolve(activeAlert?.toWritableMap())
  }

  @ReactMethod
  fun isAvailable(promise: Promise) {
    promise.resolve(true)
  }

  @ReactMethod
  fun canScheduleExactAlarms(promise: Promise) {
    try {
      val alarmManager = reactContext.getSystemService(Context.ALARM_SERVICE) as AlarmManager
      val allowed =
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
          alarmManager.canScheduleExactAlarms()
        } else {
          true
        }
      promise.resolve(allowed)
    } catch (error: Exception) {
      promise.reject("ALARM_ALERT_EXACT_CHECK_FAILED", error)
    }
  }

  @ReactMethod
  fun openExactAlarmSettings(promise: Promise) {
    try {
      val intent =
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
          Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM).apply {
            data = Uri.parse("package:${reactContext.packageName}")
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
          }
        } else {
          Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS).apply {
            data = Uri.parse("package:${reactContext.packageName}")
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
          }
        }

      reactContext.startActivity(intent)
      promise.resolve(true)
    } catch (error: Exception) {
      promise.reject("ALARM_ALERT_OPEN_EXACT_SETTINGS_FAILED", error)
    }
  }

  @ReactMethod
  fun isIgnoringBatteryOptimizations(promise: Promise) {
    try {
      val powerManager = reactContext.getSystemService(Context.POWER_SERVICE) as? PowerManager
      val ignoring =
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
          powerManager?.isIgnoringBatteryOptimizations(reactContext.packageName) ?: false
        } else {
          true
        }
      promise.resolve(ignoring)
    } catch (error: Exception) {
      promise.reject("ALARM_ALERT_BATTERY_CHECK_FAILED", error)
    }
  }

  @ReactMethod
  fun openBatteryOptimizationSettings(promise: Promise) {
    try {
      val intent =
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
          Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS).apply {
            data = Uri.parse("package:${reactContext.packageName}")
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
          }
        } else {
          Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS).apply {
            data = Uri.parse("package:${reactContext.packageName}")
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
          }
        }

      reactContext.startActivity(intent)
      promise.resolve(true)
    } catch (error: Exception) {
      promise.reject("ALARM_ALERT_OPEN_BATTERY_SETTINGS_FAILED", error)
    }
  }

  @ReactMethod
  fun canUseFullScreenIntent(promise: Promise) {
    try {
      val allowed =
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
          val notificationManager =
            reactContext.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
          notificationManager.canUseFullScreenIntent()
        } else {
          true
        }
      promise.resolve(allowed)
    } catch (error: Exception) {
      promise.reject("ALARM_ALERT_FULLSCREEN_CHECK_FAILED", error)
    }
  }

  @ReactMethod
  fun areNotificationsEnabled(promise: Promise) {
    try {
      promise.resolve(NotificationManagerCompat.from(reactContext).areNotificationsEnabled())
    } catch (error: Exception) {
      promise.reject("ALARM_ALERT_NOTIFICATIONS_CHECK_FAILED", error)
    }
  }

  @ReactMethod
  fun openNotificationSettings(promise: Promise) {
    try {
      val intent =
        Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).apply {
          putExtra(Settings.EXTRA_APP_PACKAGE, reactContext.packageName)
          addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }

      reactContext.startActivity(intent)
      promise.resolve(true)
    } catch (error: Exception) {
      promise.reject("ALARM_ALERT_OPEN_NOTIFICATION_SETTINGS_FAILED", error)
    }
  }

  @ReactMethod
  fun canDrawOverlays(promise: Promise) {
    try {
      val allowed =
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
          Settings.canDrawOverlays(reactContext)
        } else {
          true
        }
      promise.resolve(allowed)
    } catch (error: Exception) {
      promise.reject("ALARM_ALERT_OVERLAY_CHECK_FAILED", error)
    }
  }

  @ReactMethod
  fun openOverlaySettings(promise: Promise) {
    try {
      val intent =
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
          Intent(
            Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
            Uri.parse("package:${reactContext.packageName}"),
          ).apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
          }
        } else {
          Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS).apply {
            data = Uri.parse("package:${reactContext.packageName}")
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
          }
        }

      reactContext.startActivity(intent)
      promise.resolve(true)
    } catch (error: Exception) {
      promise.reject("ALARM_ALERT_OPEN_OVERLAY_SETTINGS_FAILED", error)
    }
  }

  @ReactMethod
  fun openFullScreenIntentSettings(promise: Promise) {
    try {
      val intent =
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
          Intent(Settings.ACTION_MANAGE_APP_USE_FULL_SCREEN_INTENT).apply {
            data = Uri.parse("package:${reactContext.packageName}")
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
          }
        } else {
          Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS).apply {
            data = Uri.parse("package:${reactContext.packageName}")
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
          }
        }

      reactContext.startActivity(intent)
      promise.resolve(true)
    } catch (error: Exception) {
      promise.reject("ALARM_ALERT_OPEN_FULLSCREEN_SETTINGS_FAILED", error)
    }
  }

  @ReactMethod
  fun addListener(eventName: String) {
    // Required by NativeEventEmitter on Android.
  }

  @ReactMethod
  fun removeListeners(count: Int) {
    // Required by NativeEventEmitter on Android.
  }

  private fun payloadFromMap(map: ReadableMap): AlarmAlertPayload? {
    val type = map.getString("type") ?: return null
    val triggerAtMs = if (map.hasKey("triggerAtMs")) map.getDouble("triggerAtMs").toLong() else 0L

    if (triggerAtMs <= 0L) {
      return null
    }

    return AlarmAlertPayload(
      type = type,
      title = map.getString("title").orEmpty(),
      body = map.getString("body").orEmpty(),
      severity = map.getString("severity") ?: AlarmAlertConstants.SEVERITY_WARNING,
      playSound = if (map.hasKey("playSound")) map.getBoolean("playSound") else true,
      vibrate = if (map.hasKey("vibrate")) map.getBoolean("vibrate") else true,
      triggerAtMs = triggerAtMs,
    )
  }

  private fun scheduleExactAlarm(
    alarmManager: AlarmManager,
    triggerAtMs: Long,
    pendingIntent: PendingIntent,
  ) {
    try {
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
        val showIntent = PendingIntent.getActivity(
          reactContext,
          9000,
          packageManagerLaunchIntent(),
          PendingIntent.FLAG_UPDATE_CURRENT or AlarmAlertBridge.pendingIntentImmutableFlag(),
          pendingIntentActivityOptions(),
        )
        alarmManager.setAlarmClock(
          AlarmManager.AlarmClockInfo(triggerAtMs, showIntent),
          pendingIntent,
        )
      } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S && !alarmManager.canScheduleExactAlarms()) {
        alarmManager.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAtMs, pendingIntent)
      } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
        alarmManager.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAtMs, pendingIntent)
      } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.KITKAT) {
        alarmManager.setExact(AlarmManager.RTC_WAKEUP, triggerAtMs, pendingIntent)
      } else {
        alarmManager.set(AlarmManager.RTC_WAKEUP, triggerAtMs, pendingIntent)
      }
    } catch (_: SecurityException) {
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
        alarmManager.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAtMs, pendingIntent)
      } else {
        alarmManager.set(AlarmManager.RTC_WAKEUP, triggerAtMs, pendingIntent)
      }
    }
  }

  private fun packageManagerLaunchIntent(): Intent =
    (reactContext.packageManager.getLaunchIntentForPackage(reactContext.packageName)
      ?: Intent(reactContext, MainActivity::class.java)).apply {
      flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP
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
    private const val TAG = "OvenAlarmModule"
  }
}
