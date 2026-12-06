package com.komadrop.app

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.view.View
import android.widget.RemoteViews
import org.json.JSONObject

class KomaDropWidgetProvider : AppWidgetProvider() {

    override fun onUpdate(
        context: Context,
        appWidgetManager: AppWidgetManager,
        appWidgetIds: IntArray
    ) {
        for (appWidgetId in appWidgetIds) {
            updateAppWidget(context, appWidgetManager, appWidgetId)
        }
    }

    override fun onReceive(context: Context, intent: Intent) {
        super.onReceive(context, intent)
        if (intent.action == ACTION_REFRESH_WIDGET) {
            val manager = AppWidgetManager.getInstance(context)
            val component = ComponentName(context, KomaDropWidgetProvider::class.java)
            val ids = manager.getAppWidgetIds(component)
            onUpdate(context, manager, ids)
        }
    }

    companion object {
        const val ACTION_REFRESH_WIDGET = "com.komadrop.app.ACTION_REFRESH_WIDGET"
        private const val PREFS_GROUP = "KomaDropWidgetPrefs"
        private const val WIDGET_TODAY_KEY = "komadrop_widget_today"

        private val ROW_IDS = intArrayOf(
            R.id.widget_row_1,
            R.id.widget_row_2,
            R.id.widget_row_3,
            R.id.widget_row_4
        )
        private val TITLE_IDS = intArrayOf(
            R.id.widget_title_1,
            R.id.widget_title_2,
            R.id.widget_title_3,
            R.id.widget_title_4
        )
        private val META_IDS = intArrayOf(
            R.id.widget_meta_1,
            R.id.widget_meta_2,
            R.id.widget_meta_3,
            R.id.widget_meta_4
        )
        private val BADGE_IDS = intArrayOf(
            R.id.widget_badge_1,
            R.id.widget_badge_2,
            R.id.widget_badge_3,
            R.id.widget_badge_4
        )

        fun updateAppWidget(
            context: Context,
            appWidgetManager: AppWidgetManager,
            appWidgetId: Int
        ) {
            val views = RemoteViews(context.packageName, R.layout.widget_komadrop)

            // Refresh button action
            val refreshIntent = Intent(context, KomaDropWidgetProvider::class.java).apply {
                action = ACTION_REFRESH_WIDGET
            }
            val refreshPending = PendingIntent.getBroadcast(
                context,
                100,
                refreshIntent,
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
            )
            views.setOnClickPendingIntent(R.id.widget_refresh_btn, refreshPending)

            // Header click opens KomaDrop app
            val launchIntent = context.packageManager.getLaunchIntentForPackage(context.packageName)
            if (launchIntent != null) {
                val openAppPending = PendingIntent.getActivity(
                    context,
                    101,
                    launchIntent,
                    PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
                )
                views.setOnClickPendingIntent(R.id.widget_header_title, openAppPending)
            }

            // Read synced JSON from Capacitor Preferences ("KomaDropWidgetPrefs")
            val prefs = context.getSharedPreferences(PREFS_GROUP, Context.MODE_PRIVATE)
            val rawJson = prefs.getString(WIDGET_TODAY_KEY, null)

            for (rowId in ROW_IDS) {
                views.setViewVisibility(rowId, View.GONE)
            }

            if (rawJson.isNullOrBlank()) {
                views.setViewVisibility(R.id.widget_empty_state, View.VISIBLE)
            } else {
                try {
                    val root = JSONObject(rawJson)
                    val items = root.optJSONArray("items")
                    if (items == null || items.length() == 0) {
                        views.setViewVisibility(R.id.widget_empty_state, View.VISIBLE)
                    } else {
                        views.setViewVisibility(R.id.widget_empty_state, View.GONE)
                        val count = minOf(items.length(), ROW_IDS.size)

                        for (i in 0 until count) {
                            val item = items.getJSONObject(i)
                            val title = item.optString("title", "Untitled")
                            val progress = item.optString("progressLabel", "")
                            val dropTime = item.optString("dropTime", "")
                            val url = item.optString("url", "")
                            val isUnread = item.optBoolean("isUnread", false)

                            views.setViewVisibility(ROW_IDS[i], View.VISIBLE)
                            views.setTextViewText(TITLE_IDS[i], title)
                            views.setTextViewText(META_IDS[i], "$progress · $dropTime")
                            views.setViewVisibility(
                                BADGE_IDS[i],
                                if (isUnread) View.VISIBLE else View.GONE
                            )

                            if (url.startsWith("http://") || url.startsWith("https://")) {
                                val browserIntent = Intent(Intent.ACTION_VIEW, Uri.parse(url)).apply {
                                    addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                                }
                                val itemPending = PendingIntent.getActivity(
                                    context,
                                    200 + i,
                                    browserIntent,
                                    PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
                                )
                                views.setOnClickPendingIntent(ROW_IDS[i], itemPending)
                            }
                        }
                    }
                } catch (_: Exception) {
                    views.setViewVisibility(R.id.widget_empty_state, View.VISIBLE)
                }
            }

            appWidgetManager.updateAppWidget(appWidgetId, views)
        }
    }
}
