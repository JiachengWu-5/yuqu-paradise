package com.doudizhu.cardgame;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import androidx.activity.result.ActivityResult;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;

/** Uses a one-shot document picker grant. No directory or persistent storage access. */
@CapacitorPlugin(name = "YuquFiles")
public class YuquFiles extends Plugin {
    private static final int MAX = 4 * 1024 * 1024;

    @PluginMethod public void save(PluginCall call) {
        String json = call.getString("json");
        if (json == null || json.getBytes(StandardCharsets.UTF_8).length > MAX) {
            call.reject("备份为空或超过 4 MB");
            return;
        }
        String stamp = new SimpleDateFormat("yyyyMMdd-HHmmss", Locale.ROOT).format(new Date());
        Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT)
                .addCategory(Intent.CATEGORY_OPENABLE)
                .setType("application/json")
                .putExtra(Intent.EXTRA_TITLE, "羽趣乐园-" + stamp + ".json");
        launch(call, intent, "saveResult");
    }

    @PluginMethod public void open(PluginCall call) {
        // Some document providers report JSON as plain text or unknown binary.
        Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT)
                .addCategory(Intent.CATEGORY_OPENABLE).setType("*/*");
        launch(call, intent, "openResult");
    }

    private void launch(PluginCall call, Intent intent, String handler) {
        try {
            startActivityForResult(call, intent, handler);
        } catch (RuntimeException e) {
            call.reject("未找到系统文件选择器");
        }
    }

    private Uri selection(PluginCall call, ActivityResult result) {
        if (call == null) return null;
        if (result.getResultCode() != Activity.RESULT_OK) {
            JSObject response = new JSObject();
            response.put("cancelled", true);
            call.resolve(response);
            return null;
        }
        Uri uri = result.getData() == null ? null : result.getData().getData();
        if (uri == null || !"content".equals(uri.getScheme())) {
            call.reject("请选择系统文件中的文档");
            return null;
        }
        return uri;
    }

    @ActivityCallback private void saveResult(PluginCall call, ActivityResult result) {
        Uri uri = selection(call, result);
        if (uri == null) return;
        execute(() -> {
            String data = call.getString("json");
            if (data == null) {
                call.reject("备份已过期，请重新导出");
                return;
            }
            try (OutputStream out = getContext().getContentResolver().openOutputStream(uri, "wt")) {
                if (out == null) throw new IOException();
                out.write(data.getBytes(StandardCharsets.UTF_8));
                out.flush();
            } catch (Exception e) {
                call.reject("写入失败，请换个保存位置再试");
                return;
            }
            call.resolve(new JSObject());
        });
    }

    @ActivityCallback private void openResult(PluginCall call, ActivityResult result) {
        Uri uri = selection(call, result);
        if (uri == null) return;
        execute(() -> {
            ByteArrayOutputStream bytes = new ByteArrayOutputStream();
            try (InputStream in = getContext().getContentResolver().openInputStream(uri)) {
                if (in == null) throw new IOException();
                byte[] buf = new byte[8192];
                int n;
                while ((n = in.read(buf)) != -1) {
                    if (bytes.size() + n > MAX) {
                        call.reject("文件超过 4 MB");
                        return;
                    }
                    bytes.write(buf, 0, n);
                }
            } catch (Exception e) {
                call.reject("文件读取失败，请重新选择");
                return;
            }
            JSObject answer = new JSObject();
            answer.put("json", new String(bytes.toByteArray(), StandardCharsets.UTF_8));
            call.resolve(answer);
        });
    }
}
