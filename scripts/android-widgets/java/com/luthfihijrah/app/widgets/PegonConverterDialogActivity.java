package com.luthfihijrah.app.widgets;

import android.app.Activity;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Context;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.graphics.drawable.ColorDrawable;
import android.os.Bundle;
import android.text.Editable;
import android.text.TextWatcher;
import android.view.Window;
import android.view.WindowManager;
import android.widget.Button;
import android.widget.EditText;
import android.widget.TextView;
import android.widget.Toast;
import com.luthfihijrah.app.R;

/**
 * Lightweight floating dialog Activity launched directly from the Pegon home-screen widget.
 * Android RemoteViews widgets cannot host an EditText keyboard input natively, so this dialog
 * pops up instantaneously over the home screen, converts Latin -> Pegon Gundul live, and pushes
 * the result straight back onto the home screen widget card.
 */
public class PegonConverterDialogActivity extends Activity {
  private EditText inputField;
  private TextView outputLabel;
  private TextView outputView;
  private Button btnGundulMurni;
  private Button btnGundul;
  private Button btnBerharakat;
  private String currentMode = PegonTransliterator.MODE_GUNDUL_MURNI;

  @Override
  protected void onCreate(Bundle savedInstanceState) {
    super.onCreate(savedInstanceState);
    requestWindowFeature(Window.FEATURE_NO_TITLE);
    setContentView(R.layout.activity_pegon_converter_dialog);

    Window window = getWindow();
    if (window != null) {
      window.setBackgroundDrawable(new ColorDrawable(Color.TRANSPARENT));
      window.setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_STATE_VISIBLE);
      WindowManager.LayoutParams lp = window.getAttributes();
      lp.width = (int) (getResources().getDisplayMetrics().widthPixels * 0.92f);
      window.setAttributes(lp);
    }

    SharedPreferences prefs =
        getSharedPreferences(IslamicWidgetHelper.PREFS_NAME, Context.MODE_PRIVATE);
    String savedInput = prefs.getString(PegonWidgetProvider.KEY_CUSTOM_LATIN, "");
    currentMode =
        prefs.getString(PegonWidgetProvider.KEY_CUSTOM_MODE, PegonTransliterator.MODE_GUNDUL_MURNI);

    inputField = findViewById(R.id.pegon_dialog_input);
    outputLabel = findViewById(R.id.pegon_dialog_output_label);
    outputView = findViewById(R.id.pegon_dialog_output);
    btnGundulMurni = findViewById(R.id.pegon_mode_gundul_murni);
    btnGundul = findViewById(R.id.pegon_mode_gundul);
    btnBerharakat = findViewById(R.id.pegon_mode_berharakat);

    Button closeBtn = findViewById(R.id.pegon_dialog_close);
    Button clearBtn = findViewById(R.id.pegon_dialog_clear);
    Button copyBtn = findViewById(R.id.pegon_dialog_copy);
    Button applyBtn = findViewById(R.id.pegon_dialog_apply);

    Button sample1 = findViewById(R.id.pegon_sample_1);
    Button sample2 = findViewById(R.id.pegon_sample_2);
    Button sample3 = findViewById(R.id.pegon_sample_3);

    if (savedInput != null && !savedInput.isEmpty()) {
      inputField.setText(savedInput);
      inputField.setSelection(savedInput.length());
    }
    inputField.requestFocus();

    updateModeButtons();
    refreshConversion();

    inputField.addTextChangedListener(new TextWatcher() {
      @Override
      public void beforeTextChanged(CharSequence s, int start, int count, int after) {}

      @Override
      public void onTextChanged(CharSequence s, int start, int before, int count) {
        refreshConversion();
      }

      @Override
      public void afterTextChanged(Editable s) {}
    });

    btnGundulMurni.setOnClickListener(v -> {
      currentMode = PegonTransliterator.MODE_GUNDUL_MURNI;
      updateModeButtons();
      refreshConversion();
    });
    btnGundul.setOnClickListener(v -> {
      currentMode = PegonTransliterator.MODE_GUNDUL;
      updateModeButtons();
      refreshConversion();
    });
    btnBerharakat.setOnClickListener(v -> {
      currentMode = PegonTransliterator.MODE_BERHARAKAT;
      updateModeButtons();
      refreshConversion();
    });

    sample1.setOnClickListener(v -> setSample("aku cinta ngaji"));
    sample2.setOnClickListener(v -> setSample("ngaji bareng guru"));
    sample3.setOnClickListener(v -> setSample("sapa sabar slamet"));

    clearBtn.setOnClickListener(v -> {
      inputField.setText("");
      saveToWidget("", "", currentMode);
    });

    copyBtn.setOnClickListener(v -> {
      String converted = PegonTransliterator.convert(inputField.getText().toString(), currentMode);
      if (converted.isEmpty()) {
        Toast.makeText(this, "Ketik teks Latin terlebih dahulu", Toast.LENGTH_SHORT).show();
        return;
      }
      ClipboardManager cm = (ClipboardManager) getSystemService(Context.CLIPBOARD_SERVICE);
      if (cm != null) {
        cm.setPrimaryClip(ClipData.newPlainText("Pegon Gundul", converted));
        Toast.makeText(this, "Tersalin: " + converted, Toast.LENGTH_SHORT).show();
      }
    });

    applyBtn.setOnClickListener(v -> {
      String latin = inputField.getText().toString().trim();
      String converted = PegonTransliterator.convert(latin, currentMode);
      saveToWidget(latin, converted, currentMode);
      Toast.makeText(
          this,
          latin.isEmpty() ? "Widget dikembalikan ke tampilan awal" : "Ditampilkan di Widget Pegon",
          Toast.LENGTH_SHORT).show();
      finish();
    });

    closeBtn.setOnClickListener(v -> finish());
  }

  private void setSample(String sample) {
    inputField.setText(sample);
    inputField.setSelection(sample.length());
  }

  private void updateModeButtons() {
    styleModeButton(btnGundulMurni, PegonTransliterator.MODE_GUNDUL_MURNI.equals(currentMode));
    styleModeButton(btnGundul, PegonTransliterator.MODE_GUNDUL.equals(currentMode));
    styleModeButton(btnBerharakat, PegonTransliterator.MODE_BERHARAKAT.equals(currentMode));
  }

  private void styleModeButton(Button btn, boolean active) {
    btn.setBackgroundResource(active ? R.drawable.widget_slot_emerald : R.drawable.widget_pegon_inset);
    btn.setTextColor(active ? 0xFFFDE68A : 0xFF022C22);
  }

  private void refreshConversion() {
    String latin = inputField.getText().toString();
    String converted = PegonTransliterator.convert(latin, currentMode);
    outputLabel.setText("Hasil Pegon " + PegonTransliterator.getModeLabel(currentMode));
    if (converted.isEmpty()) {
      outputView.setText("Hasil Pegon akan muncul otomatis...");
      outputView.setTextSize(14f);
      outputView.setTextColor(0xFFA7F3D0);
    } else {
      outputView.setText(converted);
      outputView.setTextSize(26f);
      outputView.setTextColor(0xFFFEF3C7);
    }
  }

  private void saveToWidget(String latin, String converted, String mode) {
    SharedPreferences prefs =
        getSharedPreferences(IslamicWidgetHelper.PREFS_NAME, Context.MODE_PRIVATE);
    prefs
        .edit()
        .putString(PegonWidgetProvider.KEY_CUSTOM_LATIN, latin)
        .putString(PegonWidgetProvider.KEY_CUSTOM_PEGON, converted)
        .putString(PegonWidgetProvider.KEY_CUSTOM_MODE, mode)
        .apply();
    PegonWidgetProvider.updateAllPegonWidgets(this);
  }
}
