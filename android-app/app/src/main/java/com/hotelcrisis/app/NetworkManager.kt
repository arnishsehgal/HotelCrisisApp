package com.hotelcrisis.app

import android.util.Log
import io.socket.client.IO
import io.socket.client.Socket
import org.json.JSONArray
import org.json.JSONObject

class NetworkManager(private val onAlertReceived: (String) -> Unit) {

    private var socket: Socket? = null
    private val TAG = "NetworkManager"
    
    // Replace with your actual local IP address when testing on a real device
    private val BACKEND_URL = "http://10.0.2.2:3000" // 10.0.2.2 is local loopback for Android Emulator

    fun connect() {
        try {
            socket = IO.socket(BACKEND_URL)
            
            socket?.on(Socket.EVENT_CONNECT) {
                Log.d(TAG, "Connected to backend server")
            }

            socket?.on("emergency_alert") { args ->
                if (args.isNotEmpty()) {
                    val alert = args[0] as JSONObject
                    val type = alert.optString("type", "SOS")
                    val location = alert.optString("location", "Unknown")
                    onAlertReceived("Cloud Alert: $type at $location")
                }
            }
            
            socket?.on("sync_emergencies") { args ->
                if (args.isNotEmpty()) {
                    val alerts = args[0] as JSONArray
                    if (alerts.length() > 0) {
                         onAlertReceived("Sync: ${alerts.length()} active emergencies")
                    }
                }
            }

            socket?.connect()
        } catch (e: Exception) {
            Log.e(TAG, "Socket.IO Connection error", e)
        }
    }

    fun sendSos(deviceId: String, type: String = "GUEST_SOS", location: String = "Room 404", timestamp: String = System.currentTimeMillis().toString()) {
        if (socket?.connected() == true) {
            val sosData = JSONObject().apply {
                put("deviceId", deviceId)
                put("type", type)
                put("location", location)
                put("timestamp", timestamp)
            }
            socket?.emit("trigger_sos", sosData)
            Log.d(TAG, "Sent SOS to backend: $type at $location")
        } else {
            Log.w(TAG, "Cannot send SOS to backend: not connected")
        }
    }

    fun disconnect() {
        socket?.disconnect()
    }
}
