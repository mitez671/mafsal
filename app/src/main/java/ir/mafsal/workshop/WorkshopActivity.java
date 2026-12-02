package ir.mafsal.workshop;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.graphics.Color;
import android.os.Bundle;
import android.util.Base64;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;

public final class WorkshopActivity extends Activity {
    private static final int EXPORT = 42;
    private static final String PREFIX = "data:image/png;base64,";
    private WebView web;
    private byte[] pending;

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().setStatusBarColor(Color.rgb(20, 29, 39));
        getWindow().setNavigationBarColor(Color.rgb(20, 29, 39));
        getWindow().getDecorView().setSystemUiVisibility(0);
        web = new WebView(this);
        setContentView(web);
        WebSettings settings = web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setBlockNetworkLoads(true);
        web.addJavascriptInterface(new ExportBridge(), "MafsalAndroid");
        web.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                return true;
            }
        });
        try (InputStream source = getAssets().open("workshop.html")) {
            ByteArrayOutputStream buffer = new ByteArrayOutputStream();
            byte[] chunk = new byte[8192];
            int length;
            while ((length = source.read(chunk)) != -1) buffer.write(chunk, 0, length);
            web.loadDataWithBaseURL("https://workshop.mafsal.local/",
                new String(buffer.toByteArray(), StandardCharsets.UTF_8), "text/html", "UTF-8", null);
        } catch (IOException failure) {
            message("کارگاه باز نشد.");
        }
    }

    private final class ExportBridge {
        @JavascriptInterface public void savePng(String data) {
            if (data == null || !data.startsWith(PREFIX) || data.length() > 15000000) return;
            final byte[] bytes;
            try {
                bytes = Base64.decode(data.substring(PREFIX.length()), Base64.DEFAULT);
            } catch (IllegalArgumentException failure) {
                return;
            }
            runOnUiThread(() -> {
                if (pending != null) return;
                pending = bytes;
                Intent picker = new Intent(Intent.ACTION_CREATE_DOCUMENT)
                    .addCategory(Intent.CATEGORY_OPENABLE).setType("image/png")
                    .putExtra(Intent.EXTRA_TITLE, "mafsal.png");
                try {
                    startActivityForResult(picker, EXPORT);
                } catch (ActivityNotFoundException failure) {
                    pending = null;
                    message("انتخاب محل ذخیره در این دستگاه در دسترس نیست.");
                }
            });
        }
    }

    @Override protected void onActivityResult(int code, int result, Intent data) {
        super.onActivityResult(code, result, data);
        if (code != EXPORT) return;
        byte[] bytes = pending;
        pending = null;
        if (result != RESULT_OK || data == null || data.getData() == null) return;
        if (bytes == null) {
            message("دوباره خروجی تصویر بگیر.");
            return;
        }
        try (OutputStream target = getContentResolver().openOutputStream(data.getData())) {
            if (target == null) throw new IOException("No output stream");
            target.write(bytes);
            message("تصویر ذخیره شد.");
        } catch (IOException | SecurityException failure) {
            message("ذخیرهٔ تصویر انجام نشد.");
        }
    }

    @Override public void onBackPressed() {
        web.evaluateJavascript("(function(){var d=document.querySelector('dialog');if(!d||!d.open)return false;d.close();return true;})()",
            handled -> { if (!"true".equals(handled)) super.onBackPressed(); });
    }

    @Override protected void onPause() {
        web.onPause();
        super.onPause();
    }

    @Override protected void onResume() {
        super.onResume();
        web.onResume();
    }

    @Override protected void onDestroy() {
        web.destroy();
        super.onDestroy();
    }

    private void message(String text) {
        Toast.makeText(this, text, Toast.LENGTH_SHORT).show();
    }
}
