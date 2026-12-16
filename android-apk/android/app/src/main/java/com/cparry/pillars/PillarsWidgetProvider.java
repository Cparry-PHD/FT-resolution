package com.cparry.pillars;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.widget.RemoteViews;
import org.json.JSONObject;

public class PillarsWidgetProvider extends AppWidgetProvider {

    @Override
    public void onUpdate(Context context, AppWidgetManager appWidgetManager, int[] appWidgetIds) {
        for (int appWidgetId : appWidgetIds) {
            updateAppWidget(context, appWidgetManager, appWidgetId);
        }
    }

    public static void updateAllWidgets(Context context) {
        AppWidgetManager manager = AppWidgetManager.getInstance(context);
        ComponentName component = new ComponentName(context, PillarsWidgetProvider.class);
        int[] ids = manager.getAppWidgetIds(component);
        if (ids != null && ids.length > 0) {
            for (int id : ids) {
                updateAppWidget(context, manager, id);
            }
        }
    }

    static void updateAppWidget(Context context, AppWidgetManager appWidgetManager, int appWidgetId) {
        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_pillars);

        // Tap anywhere on the widget to open Pillars
        Intent launchIntent = new Intent(context, MainActivity.class);
        launchIntent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent pendingIntent = PendingIntent.getActivity(
            context,
            0,
            launchIntent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
        views.setOnClickPendingIntent(R.id.widget_root, pendingIntent);

        SharedPreferences prefs = context.getSharedPreferences(
            PillarsWidgetPlugin.PREFS_NAME,
            Context.MODE_PRIVATE
        );
        String jsonStr = prefs.getString(PillarsWidgetPlugin.KEY_SNAPSHOT, null);

        if (jsonStr != null) {
            try {
                JSONObject root = new JSONObject(jsonStr);
                int year = root.optInt("year", 0);
                int pacePct = root.optInt("pacePct", 0);
                if (year > 0) {
                    views.setTextViewText(R.id.widget_subtitle, year + " · " + pacePct + "% of yr");
                }

                JSONObject physical = root.optJSONObject("physical");
                if (physical != null) {
                    views.setTextViewText(R.id.pushups_value, physical.optString("pushupsLabel", "0 / 10,000"));
                    views.setProgressBar(R.id.pushups_bar, 100, clamp(physical.optInt("pushupsPct", 0)), false);

                    views.setTextViewText(R.id.miles_value, physical.optString("milesLabel", "0 / 500 mi"));
                    views.setProgressBar(R.id.miles_bar, 100, clamp(physical.optInt("milesPct", 0)), false);
                }

                JSONObject mental = root.optJSONObject("mental");
                if (mental != null) {
                    views.setTextViewText(R.id.books_value, mental.optString("booksLabel", "0 / 12"));
                    views.setProgressBar(R.id.books_bar, 100, clamp(mental.optInt("booksPct", 0)), false);

                    views.setTextViewText(R.id.papers_value, mental.optString("papersLabel", "0 / 24"));
                    views.setProgressBar(R.id.papers_bar, 100, clamp(mental.optInt("papersPct", 0)), false);
                }

                JSONObject spiritual = root.optJSONObject("spiritual");
                if (spiritual != null) {
                    views.setTextViewText(R.id.study_value, spiritual.optString("studyLabel", "0 / 30 min"));
                    views.setProgressBar(R.id.study_bar, 100, clamp(spiritual.optInt("studyPct", 0)), false);

                    views.setTextViewText(R.id.meditation_value, spiritual.optString("meditationLabel", "0% (0d)"));
                    views.setProgressBar(R.id.meditation_bar, 100, clamp(spiritual.optInt("meditationPct", 0)), false);
                }
            } catch (Exception ignored) {
                views.setTextViewText(R.id.widget_subtitle, "Tap to refresh");
            }
        } else {
            views.setTextViewText(R.id.widget_subtitle, "Open app to load");
        }

        appWidgetManager.updateAppWidget(appWidgetId, views);
    }

    private static int clamp(int pct) {
        return Math.max(0, Math.min(100, pct));
    }
}
