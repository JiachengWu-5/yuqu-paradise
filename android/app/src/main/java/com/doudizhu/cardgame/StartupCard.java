package com.doudizhu.cardgame;

import android.app.Activity;
import android.content.Context;
import android.content.SharedPreferences;
import android.graphics.BitmapFactory;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.WebView;
import android.widget.ImageView;
import android.widget.TextView;
import com.getcapacitor.WebViewListener;
import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/** Fill the gap between the OS splash and WebView's first real frame. */
final class StartupCard extends WebViewListener {
    private View cover;
    private int index = -1;

    void show(Activity activity) {
        ViewGroup root = activity.findViewById(android.R.id.content);
        cover = activity.getLayoutInflater().inflate(R.layout.bird_loading, root, false);
        TextView caption = cover.findViewById(R.id.opening_note);
        caption.setText(activity.getString(R.string.field_note, nextLine(activity)));
        try (InputStream scene = activity.getAssets().open("public/art/field-shore.webp")) {
            ImageView shore = cover.findViewById(R.id.opening_shore);
            BitmapFactory.Options opts = new BitmapFactory.Options();
            opts.inSampleSize = 2;
            shore.setImageBitmap(BitmapFactory.decodeStream(scene, null, opts));
        } catch (IOException ignored) {
            // The text and icon remain visible with the solid background.
        }
        root.addView(cover);
        // Fail open if WebView fails before it can send a page callback.
        cover.postDelayed(this::dismiss, 8000);
    }

    private String nextLine(Context context) {
        try (BufferedReader source = new BufferedReader(new InputStreamReader(
                context.getAssets().open("public/opening.json"), StandardCharsets.UTF_8))) {
            StringBuilder json = new StringBuilder();
            String row;
            while ((row = source.readLine()) != null) json.append(row);
            JSONArray notes = new JSONObject(json.toString()).getJSONArray("notes");
            if (notes.length() > 0) {
                SharedPreferences prefs = context.getSharedPreferences("yuqu.start", Context.MODE_PRIVATE);
                int cursor = Math.max(0, prefs.getInt("next", 0)) % notes.length();
                String tip = notes.getString(cursor);
                index = cursor;
                prefs.edit().putInt("next", (cursor + 1) % notes.length()).apply();
                return tip;
            }
        } catch (IOException | JSONException ignored) {
            // Old bundles may still be present during local development.
        }
        return context.getString(R.string.field_note_default);
    }

    @Override public void onPageLoaded(WebView web) {
        if (cover == null) return;
        // Sync the handbook's "last read" index with the native cover.
        if (index >= 0) {
            web.evaluateJavascript("window.dispatchEvent(new CustomEvent('yuqu-opening',{detail:" + index + "}))", null);
        }
        web.postVisualStateCallback(1, new WebView.VisualStateCallback() {
            @Override public void onComplete(long id) { dismiss(); }
        });
    }

    @Override public void onReceivedError(WebView web) { dismiss(); }

    private void dismiss() {
        if (cover == null) return;
        if (cover.getParent() instanceof ViewGroup) ((ViewGroup) cover.getParent()).removeView(cover);
        cover = null;
    }
}
