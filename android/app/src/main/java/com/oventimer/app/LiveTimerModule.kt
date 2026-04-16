package com.oventimer.app

import android.content.Intent
import androidx.core.content.ContextCompat
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.ReadableMap

class LiveTimerModule(private val reactContext: ReactApplicationContext) : ReactContextBaseJavaModule(reactContext) {
  override fun getName(): String = "LiveTimerModule"

  @ReactMethod
  fun sync(config: ReadableMap, promise: Promise) {
    try {
      val state = config.getString("state") ?: LiveTimerService.STATE_STOPPED

      if (state == LiveTimerService.STATE_STOPPED) {
        reactContext.stopService(Intent(reactContext, LiveTimerService::class.java))
        promise.resolve(null)
        return
      }

      val serviceIntent = Intent(reactContext, LiveTimerService::class.java).apply {
        action = LiveTimerService.ACTION_SYNC
        putExtra(LiveTimerService.EXTRA_STATE, state)
        putExtra(LiveTimerService.EXTRA_TITLE, config.getString("title") ?: "")
        putExtra(LiveTimerService.EXTRA_BODY, config.getString("body") ?: "")
        putExtra(LiveTimerService.EXTRA_FOOD_NAME, config.getString("foodName") ?: "")
        putExtra(
          LiveTimerService.EXTRA_FINISH_AT_MS,
          if (config.hasKey("finishAtMs")) config.getDouble("finishAtMs").toLong() else 0L
        )
        putExtra(
          LiveTimerService.EXTRA_REMAINING_MS,
          if (config.hasKey("remainingMs")) config.getDouble("remainingMs").toLong() else 0L
        )
      }

      ContextCompat.startForegroundService(reactContext, serviceIntent)
      promise.resolve(null)
    } catch (error: Exception) {
      promise.reject("LIVE_TIMER_SYNC_FAILED", error)
    }
  }

  @ReactMethod
  fun stop(promise: Promise) {
    try {
      reactContext.stopService(Intent(reactContext, LiveTimerService::class.java))
      promise.resolve(null)
    } catch (error: Exception) {
      promise.reject("LIVE_TIMER_STOP_FAILED", error)
    }
  }

  @ReactMethod
  fun isAvailable(promise: Promise) {
    promise.resolve(true)
  }
}
