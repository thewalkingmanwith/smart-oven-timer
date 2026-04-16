package com.oventimer.app

import android.app.AlarmManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.media.AudioAttributes
import android.net.Uri
import android.os.Build
import android.os.VibrationEffect
import android.os.Vibrator
import android.os.VibratorManager
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.WritableMap
import com.facebook.react.modules.core.DeviceEventManagerModule
import org.json.JSONArray
import org.json.JSONObject
import java.lang.ref.WeakReference

data class AlarmAlertPayload(
  val type: String,
  val title: String,
  val body: String,
  val severity: String,
  val playSound: Boolean,
  val vibrate: Boolean,
  val triggerAtMs: Long,
) {
  fun toWritableMap(): WritableMap =
    Arguments.createMap().apply {
      putString("type", type)
      putString("title", title)
      putString("body", body)
      putString("severity", severity)
      putBoolean("playSound", playSound)
      putBoolean("vibrate", vibrate)
      putDouble("triggerAtMs", triggerAtMs.toDouble())
    }

  fun toIntent(intent: Intent): Intent =
    intent.apply {
      putExtra(AlarmAlertConstants.EXTRA_TYPE, type)
      putExtra(AlarmAlertConstants.EXTRA_TITLE, title)
      putExtra(AlarmAlertConstants.EXTRA_BODY, body)
      putExtra(AlarmAlertConstants.EXTRA_SEVERITY, severity)
      putExtra(AlarmAlertConstants.EXTRA_PLAY_SOUND, playSound)
      putExtra(AlarmAlertConstants.EXTRA_VIBRATE, vibrate)
      putExtra(AlarmAlertConstants.EXTRA_TRIGGER_AT_MS, triggerAtMs)
    }

  companion object {
    fun fromIntent(intent: Intent?): AlarmAlertPayload? {
      if (intent == null) {
        return null
      }

      val type = intent.getStringExtra(AlarmAlertConstants.EXTRA_TYPE) ?: return null
      return AlarmAlertPayload(
        type = type,
        title = intent.getStringExtra(AlarmAlertConstants.EXTRA_TITLE).orEmpty(),
        body = intent.getStringExtra(AlarmAlertConstants.EXTRA_BODY).orEmpty(),
        severity = intent.getStringExtra(AlarmAlertConstants.EXTRA_SEVERITY) ?: AlarmAlertConstants.SEVERITY_WARNING,
        playSound = intent.getBooleanExtra(AlarmAlertConstants.EXTRA_PLAY_SOUND, true),
        vibrate = intent.getBooleanExtra(AlarmAlertConstants.EXTRA_VIBRATE, true),
        triggerAtMs = intent.getLongExtra(AlarmAlertConstants.EXTRA_TRIGGER_AT_MS, 0L),
      )
    }
  }
}

object AlarmAlertConstants {
  const val ACTION_TRIGGER = "com.oventimer.app.action.TRIGGER_ALERT"
  const val ACTION_START = "com.oventimer.app.action.START_ALERT"
  const val ACTION_STOP = "com.oventimer.app.action.STOP_ALERT"

  const val EXTRA_TYPE = "extra_type"
  const val EXTRA_TITLE = "extra_title"
  const val EXTRA_BODY = "extra_body"
  const val EXTRA_SEVERITY = "extra_severity"
  const val EXTRA_PLAY_SOUND = "extra_play_sound"
  const val EXTRA_VIBRATE = "extra_vibrate"
  const val EXTRA_TRIGGER_AT_MS = "extra_trigger_at_ms"

  const val TYPE_SECOND_TRAY = "second-tray"
  const val TYPE_REMOVE_SECOND_TRAY = "remove-second-tray"
  const val TYPE_FINAL_MINUTE = "final-minute"
  const val TYPE_COMPLETE = "complete"

  const val SEVERITY_WARNING = "warning"
  const val SEVERITY_ALARM = "alarm"

  const val EVENT_TRIGGERED = "ovenAlertTriggered"
  const val EVENT_STOPPED = "ovenAlertStopped"

  const val PREFS_NAME = "oven_alert_state"
  const val PREF_ACTIVE_TYPE = "active_type"
  const val PREF_ACTIVE_TITLE = "active_title"
  const val PREF_ACTIVE_BODY = "active_body"
  const val PREF_ACTIVE_SEVERITY = "active_severity"
  const val PREF_ACTIVE_PLAY_SOUND = "active_play_sound"
  const val PREF_ACTIVE_VIBRATE = "active_vibrate"
  const val PREF_ACTIVE_TRIGGER_AT_MS = "active_trigger_at_ms"
  const val PREF_SCHEDULED_ALERTS = "scheduled_alerts"
}

object AlarmAlertBridge {
  private var reactContextRef: WeakReference<ReactApplicationContext>? = null

  fun attachReactContext(reactContext: ReactApplicationContext) {
    reactContextRef = WeakReference(reactContext)
  }

  fun emit(eventName: String, payload: WritableMap?) {
    val reactContext = reactContextRef?.get() ?: return

    if (!reactContext.hasActiveReactInstance()) {
      return
    }

    reactContext
      .getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
      .emit(eventName, payload)
  }

  fun activeAlertPrefs(context: Context) =
    context.getSharedPreferences(AlarmAlertConstants.PREFS_NAME, Context.MODE_PRIVATE)

  fun saveActiveAlert(context: Context, payload: AlarmAlertPayload) {
    activeAlertPrefs(context)
      .edit()
      .putString(AlarmAlertConstants.PREF_ACTIVE_TYPE, payload.type)
      .putString(AlarmAlertConstants.PREF_ACTIVE_TITLE, payload.title)
      .putString(AlarmAlertConstants.PREF_ACTIVE_BODY, payload.body)
      .putString(AlarmAlertConstants.PREF_ACTIVE_SEVERITY, payload.severity)
      .putBoolean(AlarmAlertConstants.PREF_ACTIVE_PLAY_SOUND, payload.playSound)
      .putBoolean(AlarmAlertConstants.PREF_ACTIVE_VIBRATE, payload.vibrate)
      .putLong(AlarmAlertConstants.PREF_ACTIVE_TRIGGER_AT_MS, payload.triggerAtMs)
      .apply()
  }

  fun clearActiveAlert(context: Context) {
    activeAlertPrefs(context)
      .edit()
      .remove(AlarmAlertConstants.PREF_ACTIVE_TYPE)
      .remove(AlarmAlertConstants.PREF_ACTIVE_TITLE)
      .remove(AlarmAlertConstants.PREF_ACTIVE_BODY)
      .remove(AlarmAlertConstants.PREF_ACTIVE_SEVERITY)
      .remove(AlarmAlertConstants.PREF_ACTIVE_PLAY_SOUND)
      .remove(AlarmAlertConstants.PREF_ACTIVE_VIBRATE)
      .remove(AlarmAlertConstants.PREF_ACTIVE_TRIGGER_AT_MS)
      .apply()
  }

  fun getActiveAlert(context: Context): AlarmAlertPayload? {
    val prefs = activeAlertPrefs(context)
    val type = prefs.getString(AlarmAlertConstants.PREF_ACTIVE_TYPE, null) ?: return null
    return AlarmAlertPayload(
      type = type,
      title = prefs.getString(AlarmAlertConstants.PREF_ACTIVE_TITLE, "").orEmpty(),
      body = prefs.getString(AlarmAlertConstants.PREF_ACTIVE_BODY, "").orEmpty(),
      severity = prefs.getString(
        AlarmAlertConstants.PREF_ACTIVE_SEVERITY,
        AlarmAlertConstants.SEVERITY_WARNING
      ).orEmpty(),
      playSound = prefs.getBoolean(AlarmAlertConstants.PREF_ACTIVE_PLAY_SOUND, true),
      vibrate = prefs.getBoolean(AlarmAlertConstants.PREF_ACTIVE_VIBRATE, true),
      triggerAtMs = prefs.getLong(AlarmAlertConstants.PREF_ACTIVE_TRIGGER_AT_MS, 0L),
    )
  }

  fun emitTriggered(payload: AlarmAlertPayload) {
    emit(AlarmAlertConstants.EVENT_TRIGGERED, payload.toWritableMap())
  }

  fun emitStopped(type: String?) {
    emit(
      AlarmAlertConstants.EVENT_STOPPED,
      Arguments.createMap().apply {
        putString("type", type)
      }
    )
  }

  fun requestCodeForType(type: String): Int =
    when (type) {
      AlarmAlertConstants.TYPE_SECOND_TRAY -> 7401
      AlarmAlertConstants.TYPE_REMOVE_SECOND_TRAY -> 7402
      AlarmAlertConstants.TYPE_FINAL_MINUTE -> 7403
      AlarmAlertConstants.TYPE_COMPLETE -> 7404
      else -> 7499
    }

  fun createTriggerPendingIntent(context: Context, payload: AlarmAlertPayload): PendingIntent {
    val intent = payload.toIntent(
      Intent(context, AlarmAlertReceiver::class.java).apply {
        action = AlarmAlertConstants.ACTION_TRIGGER
      }
    )

    return PendingIntent.getBroadcast(
      context,
      requestCodeForType(payload.type),
      intent,
      PendingIntent.FLAG_UPDATE_CURRENT or pendingIntentImmutableFlag(),
    )
  }

  fun cancelScheduledAlert(context: Context, type: String) {
    val intent = Intent(context, AlarmAlertReceiver::class.java).apply {
      action = AlarmAlertConstants.ACTION_TRIGGER
      putExtra(AlarmAlertConstants.EXTRA_TYPE, type)
    }

    val pendingIntent = PendingIntent.getBroadcast(
      context,
      requestCodeForType(type),
      intent,
      PendingIntent.FLAG_NO_CREATE or pendingIntentImmutableFlag(),
    )

    if (pendingIntent != null) {
      val alarmManager = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
      alarmManager.cancel(pendingIntent)
      pendingIntent.cancel()
    }

    removeScheduledAlert(context, type)
  }

  fun cancelAllScheduledAlerts(context: Context) {
    listOf(
      AlarmAlertConstants.TYPE_SECOND_TRAY,
      AlarmAlertConstants.TYPE_REMOVE_SECOND_TRAY,
      AlarmAlertConstants.TYPE_FINAL_MINUTE,
      AlarmAlertConstants.TYPE_COMPLETE,
    ).forEach { type ->
      cancelScheduledAlert(context, type)
    }

    activeAlertPrefs(context)
      .edit()
      .remove(AlarmAlertConstants.PREF_SCHEDULED_ALERTS)
      .apply()
  }

  fun saveScheduledAlert(context: Context, payload: AlarmAlertPayload) {
    val alerts = mutableMapOf<String, AlarmAlertPayload>()
    getScheduledAlerts(context).forEach { alerts[it.type] = it }
    alerts[payload.type] = payload
    persistScheduledAlerts(context, alerts.values.toList())
  }

  fun removeScheduledAlert(context: Context, type: String) {
    val alerts = getScheduledAlerts(context)
      .filterNot { it.type == type }
    persistScheduledAlerts(context, alerts)
  }

  fun getScheduledAlerts(context: Context): List<AlarmAlertPayload> {
    val raw = activeAlertPrefs(context).getString(AlarmAlertConstants.PREF_SCHEDULED_ALERTS, null) ?: return emptyList()

    return runCatching {
      val json = JSONArray(raw)
      buildList {
        for (index in 0 until json.length()) {
          val item = json.optJSONObject(index) ?: continue
          add(
            AlarmAlertPayload(
              type = item.optString("type"),
              title = item.optString("title"),
              body = item.optString("body"),
              severity = item.optString("severity", AlarmAlertConstants.SEVERITY_WARNING),
              playSound = item.optBoolean("playSound", true),
              vibrate = item.optBoolean("vibrate", true),
              triggerAtMs = item.optLong("triggerAtMs", 0L),
            )
          )
        }
      }.filter { it.type.isNotBlank() && it.triggerAtMs > 0L }
    }.getOrDefault(emptyList())
  }

  private fun persistScheduledAlerts(context: Context, alerts: List<AlarmAlertPayload>) {
    if (alerts.isEmpty()) {
      activeAlertPrefs(context)
        .edit()
        .remove(AlarmAlertConstants.PREF_SCHEDULED_ALERTS)
        .apply()
      return
    }

    val json = JSONArray()
    alerts.forEach { payload ->
      json.put(
        JSONObject().apply {
          put("type", payload.type)
          put("title", payload.title)
          put("body", payload.body)
          put("severity", payload.severity)
          put("playSound", payload.playSound)
          put("vibrate", payload.vibrate)
          put("triggerAtMs", payload.triggerAtMs)
        }
      )
    }

    activeAlertPrefs(context)
      .edit()
      .putString(AlarmAlertConstants.PREF_SCHEDULED_ALERTS, json.toString())
      .apply()
  }

  fun pendingIntentImmutableFlag(): Int =
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) PendingIntent.FLAG_IMMUTABLE else 0

  fun defaultSoundUri(severity: String): Uri =
    android.media.RingtoneManager.getDefaultUri(
      if (severity == AlarmAlertConstants.SEVERITY_ALARM) {
        android.media.RingtoneManager.TYPE_ALARM
      } else {
        android.media.RingtoneManager.TYPE_NOTIFICATION
      }
    )

  fun audioAttributesForSeverity(severity: String): AudioAttributes =
    AudioAttributes.Builder()
      .setUsage(
        if (severity == AlarmAlertConstants.SEVERITY_ALARM) {
          AudioAttributes.USAGE_ALARM
        } else {
          AudioAttributes.USAGE_NOTIFICATION_EVENT
        }
      )
      .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
      .build()

  fun vibrator(context: Context): Vibrator? =
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
      val manager = context.getSystemService(Context.VIBRATOR_MANAGER_SERVICE) as? VibratorManager
      manager?.defaultVibrator
    } else {
      @Suppress("DEPRECATION")
      context.getSystemService(Context.VIBRATOR_SERVICE) as? Vibrator
    }

  fun vibrate(context: Context, enabled: Boolean) {
    if (!enabled) {
      return
    }

    val vibrator = vibrator(context) ?: return

    if (!vibrator.hasVibrator()) {
      return
    }

    val pattern = longArrayOf(0, 400, 250, 400)

    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      vibrator.vibrate(VibrationEffect.createWaveform(pattern, 0))
    } else {
      @Suppress("DEPRECATION")
      vibrator.vibrate(pattern, 0)
    }
  }

  fun stopVibration(context: Context) {
    vibrator(context)?.cancel()
  }
}
