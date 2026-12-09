package com.e39dash.app.service

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.core.app.ServiceCompat
import androidx.core.content.ContextCompat
import androidx.lifecycle.LifecycleService
import androidx.lifecycle.lifecycleScope
import com.e39dash.app.R
import com.e39dash.app.app.E39DashApplication
import com.e39dash.app.app.MainActivity
import com.e39dash.app.domain.SessionState
import com.e39dash.app.session.ForegroundPort
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.launch

/**
 * Keeps the process in the foreground while connected to the car, so polling
 * continues with the screen off. The session itself lives in the app container.
 */
class LiveDataService : LifecycleService() {
    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        super.onStartCommand(intent, flags, startId)
        val type = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            ServiceInfo.FOREGROUND_SERVICE_TYPE_CONNECTED_DEVICE
        } else {
            0
        }
        ServiceCompat.startForeground(this, NOTIFICATION_ID, buildNotification(), type)
        // Safety net: stop as soon as the session is no longer active, even if a stop call was missed.
        val session = (application as E39DashApplication).container.liveDataSession
        lifecycleScope.launch {
            session.state.first { it is SessionState.Disconnected || it is SessionState.Failed }
            stopSelf()
        }
        return START_NOT_STICKY
    }

    private fun buildNotification(): Notification {
        val manager = getSystemService(NotificationManager::class.java)
        manager.createNotificationChannel(
            NotificationChannel(
                CHANNEL_ID,
                getString(R.string.notification_channel),
                NotificationManager.IMPORTANCE_LOW,
            ),
        )
        val openApp = PendingIntent.getActivity(
            this,
            0,
            Intent(this, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP),
            PendingIntent.FLAG_IMMUTABLE,
        )
        return NotificationCompat.Builder(this, CHANNEL_ID)
            .setSmallIcon(R.drawable.ic_notification)
            .setContentTitle(getString(R.string.notification_title))
            .setContentText(getString(R.string.notification_text))
            .setContentIntent(openApp)
            .setOngoing(true)
            .build()
    }

    private companion object {
        const val CHANNEL_ID = "live_data"
        const val NOTIFICATION_ID = 39
    }
}

class LiveDataServiceController(private val context: Context) : ForegroundPort {
    override fun start() {
        // A refused start (e.g. app already in background) must not break the session itself.
        runCatching { ContextCompat.startForegroundService(context, Intent(context, LiveDataService::class.java)) }
    }

    override fun stop() {
        context.stopService(Intent(context, LiveDataService::class.java))
    }
}
