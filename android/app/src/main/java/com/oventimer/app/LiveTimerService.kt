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
import android.graphics.BitmapFactory
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.app.ServiceCompat

class LiveTimerService : Service() {
  private val handler = Handler(Looper.getMainLooper())
  private var finishRunnable: Runnable? = null

  override fun onCreate() {
    super.onCreate()
    ensureChannel()
  }

  override fun onBind(intent: Intent?): IBinder? = null

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    if (intent?.action != ACTION_SYNC) {
      return START_NOT_STICKY
    }

    val state = intent.getStringExtra(EXTRA_STATE) ?: STATE_STOPPED

    if (state == STATE_STOPPED) {
      stopTimerService()
      return START_NOT_STICKY
    }

    val title = intent.getStringExtra(EXTRA_TITLE).orEmpty()
    val body = intent.getStringExtra(EXTRA_BODY).orEmpty()
    val foodName = intent.getStringExtra(EXTRA_FOOD_NAME).orEmpty()
    val finishAtMs = intent.getLongExtra(EXTRA_FINISH_AT_MS, 0L)
    val remainingMs = intent.getLongExtra(EXTRA_REMAINING_MS, 0L)

    ServiceCompat.startForeground(
      this,
      NOTIFICATION_ID,
      buildNotification(state, title, body, foodName, finishAtMs, remainingMs),
      foregroundServiceType(),
    )
    scheduleFinishIfNeeded(state, finishAtMs, remainingMs)

    return START_STICKY
  }

  override fun onDestroy() {
    clearFinishCallback()
    super.onDestroy()
  }

  private fun buildNotification(
    state: String,
    title: String,
    body: String,
    foodName: String,
    finishAtMs: Long,
    remainingMs: Long,
  ): Notification {
    val launchIntent = packageManager.getLaunchIntentForPackage(packageName)?.apply {
      flags = Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP
    }
    val previewIntent =
      Intent(this, LiveTimerPreviewActivity::class.java).apply {
        flags =
          Intent.FLAG_ACTIVITY_NEW_TASK or
            Intent.FLAG_ACTIVITY_SINGLE_TOP or
            Intent.FLAG_ACTIVITY_CLEAR_TOP
        putExtra(EXTRA_STATE, state)
        putExtra(EXTRA_TITLE, title)
        putExtra(EXTRA_BODY, body)
        putExtra(EXTRA_FOOD_NAME, foodName)
        putExtra(EXTRA_FINISH_AT_MS, finishAtMs)
        putExtra(EXTRA_REMAINING_MS, remainingMs)
      }

    val contentIntent = launchIntent?.let {
      PendingIntent.getActivity(
        this,
        0,
        it,
        PendingIntent.FLAG_UPDATE_CURRENT or pendingIntentImmutableFlag(),
        pendingIntentActivityOptions(),
      )
    }
    val previewPendingIntent =
      PendingIntent.getActivity(
        this,
        77,
        previewIntent,
        PendingIntent.FLAG_UPDATE_CURRENT or pendingIntentImmutableFlag(),
        pendingIntentActivityOptions(),
      )

    val builder = NotificationCompat.Builder(this, CHANNEL_ID)
      .setSmallIcon(R.mipmap.ic_launcher)
      .setContentTitle(title.ifBlank { getString(R.string.app_name) })
      .setContentText(buildContentText(state, body, foodName, remainingMs))
      .setSubText(foodName.ifBlank { null })
      .setOnlyAlertOnce(true)
      .setOngoing(state == STATE_RUNNING || state == STATE_PAUSED)
      .setSilent(true)
      .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
      .setPriority(NotificationCompat.PRIORITY_HIGH)
      .setCategory(NotificationCompat.CATEGORY_REMINDER)
      .setColor(getStateAccentColor(state, remainingMs))
      .setColorized(true)
      .setStyle(
        NotificationCompat.BigTextStyle()
          .bigText(buildExpandedText(state, body, foodName, remainingMs))
          .setBigContentTitle(title.ifBlank { getString(R.string.app_name) })
          .setSummaryText(getStateLabel(state, remainingMs))
      )

    builder.setLargeIcon(BitmapFactory.decodeResource(resources, R.mipmap.ic_launcher_round))

    if (contentIntent != null) {
      builder.setContentIntent(contentIntent)
    }

    if (state == STATE_RUNNING && finishAtMs > System.currentTimeMillis()) {
      builder.setFullScreenIntent(previewPendingIntent, true)
    }

    if (state == STATE_RUNNING && finishAtMs > System.currentTimeMillis()) {
      builder.setWhen(finishAtMs)
      builder.setShowWhen(true)
      builder.setUsesChronometer(true)
      builder.setChronometerCountDown(true)
    } else {
      builder.setShowWhen(false)
      builder.setUsesChronometer(false)
    }

    return builder.build()
  }

  private fun buildContentText(state: String, body: String, foodName: String, remainingMs: Long): String {
    return when (state) {
      STATE_PAUSED -> {
        val pausedLabel = formatDuration(remainingMs)
        if (foodName.isBlank()) "Paused at $pausedLabel" else "$foodName paused at $pausedLabel"
      }
      STATE_RUNNING -> if (body.isBlank()) "Cooking in progress" else body
      else -> body.ifBlank { "Timer ready" }
    }
  }

  private fun buildExpandedText(state: String, body: String, foodName: String, remainingMs: Long): String {
    val header = when (state) {
      STATE_PAUSED -> "Paused at ${formatDuration(remainingMs)}"
      else -> body.ifBlank { "Oven session is active" }
    }
    val details = mutableListOf<String>()
    if (foodName.isNotBlank()) {
      details.add(foodName)
    }
    details.add(getStateLabel(state, remainingMs))

    return listOf(header, details.joinToString(" - ")).joinToString("\n")
  }

  private fun getStateLabel(state: String, remainingMs: Long): String {
    return when {
      state == STATE_PAUSED -> "Paused"
      remainingMs in 1 until 60_000 -> "Final minute"
      else -> "Live timer"
    }
  }

  private fun getStateAccentColor(state: String, remainingMs: Long): Int {
    return when {
      state == STATE_PAUSED -> 0xFFAA6C47.toInt()
      remainingMs in 1 until 60_000 -> 0xFFE6502E.toInt()
      else -> 0xFFFF7A22.toInt()
    }
  }

  private fun scheduleFinishIfNeeded(state: String, finishAtMs: Long, remainingMs: Long) {
    clearFinishCallback()

    if (state != STATE_RUNNING) {
      return
    }

    val delayMs = when {
      finishAtMs > System.currentTimeMillis() -> finishAtMs - System.currentTimeMillis()
      remainingMs > 0L -> remainingMs
      else -> 0L
    }

    finishRunnable = Runnable {
      NotificationManagerCompat.from(this).cancel(NOTIFICATION_ID)
      stopTimerService()
    }

    handler.postDelayed(finishRunnable!!, delayMs)
  }

  private fun clearFinishCallback() {
    finishRunnable?.let(handler::removeCallbacks)
    finishRunnable = null
  }

  private fun stopTimerService() {
    clearFinishCallback()
    stopForeground(STOP_FOREGROUND_REMOVE)
    stopSelf()
  }

  private fun ensureChannel() {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) {
      return
    }

    val notificationManager = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
    val channel = NotificationChannel(
      CHANNEL_ID,
      "Live cooking timer",
      NotificationManager.IMPORTANCE_LOW,
    ).apply {
      description = "Shows the active oven countdown on the lock screen."
      lockscreenVisibility = Notification.VISIBILITY_PUBLIC
      setSound(null, null)
      enableVibration(false)
    }

    notificationManager.createNotificationChannel(channel)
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

  private fun pendingIntentImmutableFlag(): Int =
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) PendingIntent.FLAG_IMMUTABLE else 0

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

  private fun foregroundServiceType(): Int =
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
      ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE
    } else {
      0
    }

  companion object {
    const val ACTION_SYNC = "com.oventimer.app.action.SYNC_LIVE_TIMER"
    const val EXTRA_STATE = "extra_state"
    const val EXTRA_TITLE = "extra_title"
    const val EXTRA_BODY = "extra_body"
    const val EXTRA_FOOD_NAME = "extra_food_name"
    const val EXTRA_FINISH_AT_MS = "extra_finish_at_ms"
    const val EXTRA_REMAINING_MS = "extra_remaining_ms"

    const val STATE_RUNNING = "running"
    const val STATE_PAUSED = "paused"
    const val STATE_STOPPED = "stopped"

    private const val CHANNEL_ID = "live-cooking-timer"
    private const val NOTIFICATION_ID = 5010
  }
}
