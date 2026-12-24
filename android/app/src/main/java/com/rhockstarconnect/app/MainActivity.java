package com.rhockstarconnect.app;

import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.graphics.Color;
import android.media.AudioAttributes;
import android.media.RingtoneManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.Window;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    private static final String ALERT_CHANNEL_ID = "rhockstar_alerts";

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        applyMatchingSystemBarColors();
        createHighImportanceNotificationChannel();
    }

    private void applyMatchingSystemBarColors() {
        try {
            Window window = getWindow();
            if (window == null) return;
            int brandBarColor = Color.parseColor("#0F172A");
            window.setStatusBarColor(brandBarColor);
            window.setNavigationBarColor(brandBarColor);
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                window.setNavigationBarDividerColor(brandBarColor);
            }
            WindowInsetsControllerCompat controller =
                new WindowInsetsControllerCompat(window, window.getDecorView());
            controller.setAppearanceLightStatusBars(false);
            controller.setAppearanceLightNavigationBars(false);
        } catch (Exception ignored) {
            // Best-effort bar styling across OEM Android builds
        }
    }

    private void createHighImportanceNotificationChannel() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) {
            return;
        }
        try {
            NotificationManager manager = getSystemService(NotificationManager.class);
            if (manager == null) return;

            Uri soundUri = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION);
            AudioAttributes audioAttributes = new AudioAttributes.Builder()
                .setUsage(AudioAttributes.USAGE_NOTIFICATION)
                .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                .build();

            NotificationChannel channel = new NotificationChannel(
                ALERT_CHANNEL_ID,
                "Rhockstar Connect Alerts",
                NotificationManager.IMPORTANCE_HIGH
            );
            channel.setDescription("Messages, likes, comments, mentions, follows, and platform updates");
            channel.enableVibration(true);
            channel.setVibrationPattern(new long[]{0, 220, 100, 220});
            channel.enableLights(true);
            channel.setLightColor(Color.parseColor("#A855F7"));
            if (soundUri != null) {
                channel.setSound(soundUri, audioAttributes);
            }
            manager.createNotificationChannel(channel);
        } catch (Exception ignored) {
            // Best-effort channel provisioning
        }
    }
}
