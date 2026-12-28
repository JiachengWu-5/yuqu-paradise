package com.doudizhu.cardgame;

import android.content.ContentResolver;
import android.content.ContentValues;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.provider.MediaStore;
import android.util.Base64;
import java.io.IOException;
import java.io.OutputStream;
import java.util.concurrent.Executors;
import java.util.concurrent.ExecutorService;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.PluginCall;
import com.getcapacitor.annotation.CapacitorPlugin;

/** Save only the JPEG exported by the studio. Never read the user's photo library. */
@CapacitorPlugin(name = "StudioAlbum")
public class StudioAlbum extends Plugin {
    private final ExecutorService queue = Executors.newSingleThreadExecutor();

    @Override protected void handleOnDestroy() {
        queue.shutdown();
        super.handleOnDestroy();
    }

    @PluginMethod public void save(PluginCall call) {
        if (Build.VERSION.SDK_INT < 29) {
            call.reject("Requires Android 10", "OLDER_ANDROID");
            return;
        }
        String encoded = call.getString("data");
        if (encoded == null || encoded.length() > 8000000) {
            call.reject("Invalid photo");
            return;
        }
        queue.execute(() -> {
            ContentResolver resolver = getContext().getContentResolver();
            Uri uri = null;
            try {
                byte[] data = Base64.decode(encoded, Base64.NO_WRAP);
                if (data.length < 4 || data[0] != (byte)0xff || data[1] != (byte)0xd8) {
                    throw new IOException("Not a JPEG");
                }
                ContentValues values = new ContentValues();
                values.put(MediaStore.Images.Media.DISPLAY_NAME, "羽趣乐园-" + System.currentTimeMillis() + ".jpg");
                values.put(MediaStore.Images.Media.MIME_TYPE, "image/jpeg");
                values.put(MediaStore.Images.Media.RELATIVE_PATH, Environment.DIRECTORY_PICTURES + "/羽趣乐园");
                values.put(MediaStore.Images.Media.IS_PENDING, 1);
                uri = resolver.insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, values);
                if (uri == null) throw new IOException("MediaStore insert failed");
                try (OutputStream out = resolver.openOutputStream(uri)) {
                    if (out == null) throw new IOException("Cannot save photo");
                    out.write(data);
                }
                values.clear();
                values.put(MediaStore.Images.Media.IS_PENDING, 0);
                if (resolver.update(uri, values, null, null) != 1) throw new IOException("Photo unavailable");
                call.resolve();
            } catch (Exception error) {
                if (uri != null) {
                    try { resolver.delete(uri, null, null); } catch (Exception ignored) {}
                }
                call.reject("Save failed", error);
            }
        });
    }
}
