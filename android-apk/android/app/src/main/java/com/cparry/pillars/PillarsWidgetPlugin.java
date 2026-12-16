package com.cparry.pillars;

import android.content.Context;
import android.content.SharedPreferences;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "PillarsWidget")
public class PillarsWidgetPlugin extends Plugin {
    static final String PREFS_NAME = "pillars_widget_prefs";
    static final String KEY_SNAPSHOT = "snapshot_json";

    @PluginMethod
    public void updateWidget(PluginCall call) {
        String payload = call.getString("payload");
        if (payload == null || payload.isEmpty()) {
            call.reject("Missing widget payload");
            return;
        }

        Context context = getContext();
        SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        prefs.edit().putString(KEY_SNAPSHOT, payload).apply();

        PillarsWidgetProvider.updateAllWidgets(context);
        call.resolve();
    }
}
