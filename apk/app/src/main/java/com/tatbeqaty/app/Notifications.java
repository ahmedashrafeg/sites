package com.tatbeqaty.app;

import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.os.Build;

import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;

public class Notifications {
    public static final String CHANNEL = "tatbeqaty_updates";

    public static void ensureChannel(Context c) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm != null && nm.getNotificationChannel(CHANNEL) == null) {
                NotificationChannel ch = new NotificationChannel(CHANNEL, "إشعارات المتجر", NotificationManager.IMPORTANCE_DEFAULT);
                ch.setDescription("تطبيقات جديدة وتحديثات وإشعارات حسابك");
                nm.createNotificationChannel(ch);
            }
        }
    }

    public static void show(Context c, String title, String body, String id) {
        try {
            ensureChannel(c);
            Intent i = new Intent(c, MainActivity.class);
            i.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
            int flags = PendingIntent.FLAG_UPDATE_CURRENT;
            if (Build.VERSION.SDK_INT >= 23) flags |= PendingIntent.FLAG_IMMUTABLE;
            PendingIntent pi = PendingIntent.getActivity(c, 0, i, flags);

            String t = (title == null || title.length() == 0) ? "تطبيقاتي" : title;
            String b = (body == null) ? "" : body;

            NotificationCompat.Builder nb = new NotificationCompat.Builder(c, CHANNEL)
                    .setSmallIcon(R.drawable.ic_stat_tbq)
                    .setContentTitle(t)
                    .setContentText(b)
                    .setStyle(new NotificationCompat.BigTextStyle().bigText(b))
                    .setAutoCancel(true)
                    .setContentIntent(pi);

            int nid = (id == null || id.length() == 0)
                    ? (int) (System.currentTimeMillis() % 100000)
                    : Math.abs(id.hashCode());
            NotificationManagerCompat.from(c).notify(nid, nb.build());
        } catch (Exception ignored) { }
    }
}
