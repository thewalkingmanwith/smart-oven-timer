package com.oventimer.app

import android.app.KeyguardManager
import android.content.Context
import android.content.Intent
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.view.WindowManager
import android.widget.TextView
import androidx.appcompat.app.AppCompatActivity

class LiveTimerPreviewActivity : AppCompatActivity() {
  private val handler = Handler(Looper.getMainLooper())
  private var ticker: Runnable? = null

  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    configureWindow()
    setContentView(R.layout.activity_live_timer_preview)
    bindStaticContent(intent)
  }

  override fun onNewIntent(intent: Intent) {
    super.onNewIntent(intent)
    setIntent(intent)
    bindStaticContent(intent)
    startTicker()
  }

  override fun onResume() {
    super.onResume()
    startTicker()
  }

  override fun onPause() {
    super.onPause()
    stopTicker()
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
          WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON,
      )
    }
  }

  private fun bindStaticContent(intent: Intent?) {
    findViewById<TextView>(R.id.previewTitle).text =
      intent?.getStringExtra(LiveTimerService.EXTRA_TITLE).orEmpty().ifBlank { getString(R.string.app_name) }
    findViewById<TextView>(R.id.previewBody).text =
      intent?.getStringExtra(LiveTimerService.EXTRA_BODY).orEmpty().ifBlank { getString(R.string.preview_cooking_active) }
  }

  private fun startTicker() {
    stopTicker()

    ticker =
      object : Runnable {
        override fun run() {
          val finishAtMs = intent?.getLongExtra(LiveTimerService.EXTRA_FINISH_AT_MS, 0L) ?: 0L
          val remainingMs = if (finishAtMs > 0L) finishAtMs - System.currentTimeMillis() else 0L

          if (remainingMs <= 0L) {
            findViewById<TextView>(R.id.previewCountdown).text = getString(R.string.preview_done)
            finish()
            return
          }

          findViewById<TextView>(R.id.previewCountdown).text = formatDuration(remainingMs)
          handler.postDelayed(this, 1000L)
        }
      }

    ticker?.run()
  }

  private fun stopTicker() {
    ticker?.let(handler::removeCallbacks)
    ticker = null
  }

  private fun formatDuration(durationMs: Long): String {
    val totalSeconds = (durationMs / 1000L).coerceAtLeast(0L)
    val hours = totalSeconds / 3600L
    val minutes = (totalSeconds % 3600L) / 60L
    val seconds = totalSeconds % 60L

    return if (hours > 0) {
      String.format("%d:%02d:%02d", hours, minutes, seconds)
    } else {
      String.format("%02d:%02d", minutes, seconds)
    }
  }
}
