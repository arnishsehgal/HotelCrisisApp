package com.hotelcrisis.app

import android.util.Log
import io.socket.client.IO
import io.socket.client.Socket
import org.json.JSONArray
import org.json.JSONObject

class NetworkManager(private val onAlertReceived: (String) -> Unit) {

    private var socket: Socket? = null
    private val TAG = "NetworkManager"
    
    private val BACKEND_URL = "http://10.118.194.68:3000" // Updated to physical machine IP
    
    // Offline queueing system for mesh packets
    private val offlineQueue = mutableListOf<JSONObject>()

    fun connect() {
        try {
            socket = IO.socket(BACKEND_URL)
            
            socket?.on(Socket.EVENT_CONNECT) {
                Log.d(TAG, "Connected to backend server")
                flushOfflineQueue()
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
        val sosData = JSONObject().apply {
            put("deviceId", deviceId)
            put("type", type)
            put("location", location)
            put("timestamp", timestamp)
        }
        
        if (socket?.connected() == true) {
            socket?.emit("trigger_sos", sosData)
            Log.d(TAG, "Sent SOS to backend: $type at $location")
        } else {
            Log.w(TAG, "Not connected. Queuing SOS to send later.")
            offlineQueue.add(sosData)
        }
    }

    private fun flushOfflineQueue() {
        if (offlineQueue.isNotEmpty() && socket?.connected() == true) {
            Log.d(TAG, "Flushing offline queue (${offlineQueue.size} items)")
            val iterator = offlineQueue.iterator()
            while (iterator.hasNext()) {
                val sosData = iterator.next()
                socket?.emit("trigger_sos", sosData)
                iterator.remove()
            }
        }
    }

    fun disconnect() {
        socket?.disconnect()
    }
}
