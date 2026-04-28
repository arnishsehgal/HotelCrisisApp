package com.hotelcrisis.app

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.Service
import android.content.Context
import android.content.Intent
import android.os.Build
import android.os.IBinder
import androidx.core.app.NotificationCompat

class BleService : Service() {

    private lateinit var bleManager: BleManager
    private val CHANNEL_ID = "BleMeshServiceChannel"

    override fun onCreate() {
        super.onCreate()
        createNotificationChannel()
        bleManager = BleManager(this) { senderId, location, timestamp ->
            // In a real implementation, forward to NetworkManager or local database queue
        }
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        val notification: Notification = NotificationCompat.Builder(this, CHANNEL_ID)
            .setContentTitle("Crisis Mesh Network Active")
            .setContentText("Listening for emergency BLE broadcasts in the background.")
            .setSmallIcon(android.R.drawable.ic_dialog_info)
            .build()

        startForeground(1, notification)
        
        // Start scanning in the background
        bleManager.startScanning()

        return START_STICKY
    }

    override fun onBind(intent: Intent?): IBinder? {
        return null
    }

    private fun createNotificationChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val serviceChannel = NotificationChannel(
                CHANNEL_ID,
                "BLE Mesh Service Channel",
                NotificationManager.IMPORTANCE_LOW
            )
            val manager: NotificationManager = getSystemService(NotificationManager::class.java)
            manager.createNotificationChannel(serviceChannel)
        }
    }
}
