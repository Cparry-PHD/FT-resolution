package com.cparry.pillars;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(PillarsWidgetPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
