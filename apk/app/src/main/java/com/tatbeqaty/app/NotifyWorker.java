package com.tatbeqaty.app;

import android.content.Context;
import android.os.Handler;
import android.os.Looper;
import android.webkit.JavascriptInterface;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import androidx.annotation.NonNull;
import androidx.work.Worker;
import androidx.work.WorkerParameters;

import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;

/**
 * دوريًا بيفتح صفحة المتجر في الخلفية ويخلي الصفحة نفسها تسأل عن الإشعارات
 * الجديدة وتعرضها كإشعارات نظام. من غير أي مفاتيح أو خدمات مدفوعة.
 */
public class NotifyWorker extends Worker {

    private static WebView keepAlive;

    public NotifyWorker(@NonNull Context context, @NonNull WorkerParameters params) {
        super(context, params);
    }

    @NonNull
    @Override
    public Result doWork() {
        final CountDownLatch latch = new CountDownLatch(1);
        Handler handler = new Handler(Looper.getMainLooper());
        handler.post(new Runnable() {
            @Override
            public void run() {
                try {
                    final WebView w = new WebView(getApplicationContext());
                    keepAlive = w;
                    WebSettings st = w.getSettings();
                    st.setJavaScriptEnabled(true);
                    st.setDomStorageEnabled(true);
                    st.setDatabaseEnabled(true);
                    w.addJavascriptInterface(new Bridge(latch), "AndroidNotify");
                    w.setWebViewClient(new WebViewClient() {
                        @Override
                        public void onPageFinished(WebView view, String url) {
                            try {
                                view.evaluateJavascript("window.tbqBgCheck && window.tbqBgCheck()", null);
                            } catch (Exception ignored) { }
                        }
                    });
                    w.loadUrl("https://ahmedashrafeg.github.io/sites/store/?bg=1");
                } catch (Exception e) {
                    latch.countDown();
                }
            }
        });
        try {
            latch.await(60, TimeUnit.SECONDS);
        } catch (InterruptedException ignored) { }
        try {
            if (keepAlive != null) {
                keepAlive.destroy();
                keepAlive = null;
            }
        } catch (Exception ignored) { }
        return Result.success();
    }

    public static class Bridge {
        private final CountDownLatch latch;
        Bridge(CountDownLatch l) { this.latch = l; }

        @JavascriptInterface
        public void show(String title, String body, String id) {
            Notifications.show(com.tatbeqaty.app.MainActivity.appContext(), title, body, id);
        }

        @JavascriptInterface
        public void finish() {
            try { latch.countDown(); } catch (Exception ignored) { }
        }
    }
}
