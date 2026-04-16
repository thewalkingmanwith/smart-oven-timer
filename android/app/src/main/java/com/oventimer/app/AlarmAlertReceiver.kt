package com.oventimer.app

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.util.Log
import androidx.core.content.ContextCompat

class AlarmAlertReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent?) {
    val payload = AlarmAlertPayload.fromIntent(intent)
    if (payload == null) {
      Log.e(TAG, "Alarm received without payload. action=${intent?.action}")
      return
    }

    Log.i(
      TAG,
      "Alarm received. type=${payload.type} triggerAtMs=${payload.triggerAtMs} now=${System.currentTimeMillis()}",
    )
    AlarmAlertBridge.removeScheduledAlert(context, payload.type)

    val serviceIntent = payload.toIntent(
      Intent(context, AlarmAlertService::class.java).apply {
        action = AlarmAlertConstants.ACTION_START
      }
    )

    runCatching {
      ContextCompat.startForegroundService(context, serviceIntent)
      Log.i(TAG, "Foreground service start requested for type=${payload.type}")
    }.onFailure { error ->
      Log.e(TAG, "Failed to request foreground service for type=${payload.type}", error)
    }

    val activityIntent = payload.toIntent(
      Intent(context, AlarmAlertActivity::class.java).apply {
        flags =
          Intent.FLAG_ACTIVITY_NEW_TASK or
            Intent.FLAG_ACTIVITY_SINGLE_TOP or
            Intent.FLAG_ACTIVITY_CLEAR_TOP
      }
    )

    runCatching {
      context.startActivity(activityIntent)
      Log.i(TAG, "Alarm activity start requested for type=${payload.type}")
    }.onFailure { error ->
      Log.e(TAG, "Failed to start alarm activity for type=${payload.type}", error)
    }
  }

  companion object {
    private const val TAG = "OvenAlarmReceiver"
  }
}
