package com.oventimer.app

import android.content.Intent
import android.os.Handler
import android.os.Looper
import android.provider.AlarmClock
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.ReadableArray
import com.facebook.react.bridge.ReadableMap
import java.util.Calendar

class SystemClockAlarmModule(private val reactContext: ReactApplicationContext) :
  ReactContextBaseJavaModule(reactContext) {

  override fun getName(): String = "SystemClockAlarmModule"

  @ReactMethod
  fun isAvailable(promise: Promise) {
    val probeIntent = Intent(AlarmClock.ACTION_SET_ALARM).apply {
      addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    }
    promise.resolve(probeIntent.resolveActivity(reactContext.packageManager) != null)
  }

  @ReactMethod
  fun scheduleAlarms(alerts: ReadableArray, promise: Promise) {
    try {
      val payloads = mutableListOf<SystemClockAlarmPayload>()

      for (index in 0 until alerts.size()) {
        val item = alerts.getMap(index) ?: continue
        val payload = payloadFromMap(item) ?: continue
        payloads.add(payload)
      }

      if (payloads.isEmpty()) {
        promise.resolve("")
        return
      }

      scheduleClockAlarmSequentially(
        payloads = payloads.sortedBy { it.triggerAtMs },
        index = 0,
        labels = mutableListOf(),
        promise = promise,
      )
    } catch (error: Exception) {
      promise.reject("SYSTEM_CLOCK_ALARM_SCHEDULE_FAILED", error)
    }
  }

  private fun scheduleClockAlarmSequentially(
    payloads: List<SystemClockAlarmPayload>,
    index: Int,
    labels: MutableList<String>,
    promise: Promise,
  ) {
    if (index >= payloads.size) {
      promise.resolve(labels.joinToString("|"))
      return
    }

    try {
      val payload = payloads[index]
      val calendar = Calendar.getInstance().apply {
        timeInMillis = payload.triggerAtMs
      }

      val intent = Intent(AlarmClock.ACTION_SET_ALARM).apply {
        addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        putExtra(AlarmClock.EXTRA_HOUR, calendar.get(Calendar.HOUR_OF_DAY))
        putExtra(AlarmClock.EXTRA_MINUTES, calendar.get(Calendar.MINUTE))
        putExtra(AlarmClock.EXTRA_MESSAGE, payload.label)
        putExtra(AlarmClock.EXTRA_SKIP_UI, true)
        putExtra(AlarmClock.EXTRA_VIBRATE, payload.vibrate)
      }

      reactContext.startActivity(intent)
      labels.add(payload.label)

      Handler(Looper.getMainLooper()).postDelayed(
        {
          scheduleClockAlarmSequentially(payloads, index + 1, labels, promise)
        },
        450L,
      )
    } catch (error: Exception) {
      promise.reject("SYSTEM_CLOCK_ALARM_SCHEDULE_FAILED", error)
    }
  }

  @ReactMethod
  fun dismissAlarms(labels: ReadableArray, promise: Promise) {
    try {
      for (index in 0 until labels.size()) {
        val label = labels.getString(index)?.trim().orEmpty()
        if (label.isBlank()) {
          continue
        }

        val intent = Intent(AlarmClock.ACTION_DISMISS_ALARM).apply {
          addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
          putExtra(AlarmClock.EXTRA_ALARM_SEARCH_MODE, AlarmClock.ALARM_SEARCH_MODE_LABEL)
          putExtra(AlarmClock.EXTRA_MESSAGE, label)
        }

        if (intent.resolveActivity(reactContext.packageManager) != null) {
          reactContext.startActivity(intent)
        }
      }

      promise.resolve(null)
    } catch (error: Exception) {
      promise.reject("SYSTEM_CLOCK_ALARM_DISMISS_FAILED", error)
    }
  }

  private fun payloadFromMap(map: ReadableMap): SystemClockAlarmPayload? {
    val type = map.getString("type")?.trim().orEmpty()
    val title = map.getString("title")?.trim().orEmpty()
    val triggerAtMs = if (map.hasKey("triggerAtMs")) map.getDouble("triggerAtMs").toLong() else 0L
    val vibrate = if (map.hasKey("vibrate")) map.getBoolean("vibrate") else true

    if (type.isBlank() || triggerAtMs <= 0L) {
      return null
    }

    return SystemClockAlarmPayload(
      label = "OvenTimer::$type",
      triggerAtMs = triggerAtMs,
      vibrate = vibrate,
    )
  }
}

data class SystemClockAlarmPayload(
  val label: String,
  val triggerAtMs: Long,
  val vibrate: Boolean,
)
