package com.luthfihijrah.app.widgets;

import java.util.Locale;

/**
 * Exact Java port of src/data/pegonData.ts transliterateLatinToPegonMode
 * so the Android home-screen Pegon popup converter matches the web app.
 */
public final class PegonTransliterator {
  public static final String MODE_GUNDUL_MURNI = "gundul-murni";
  public static final String MODE_GUNDUL = "gundul";
  public static final String MODE_BERHARAKAT = "berharakat";

  private static final String[][] DIGRAPH_MAP = {
    {"ng", "ڠ"},
    {"ny", "ڽ"},
    {"sy", "ش"},
    {"kh", "خ"},
    {"dh", "ض"},
    {"th", "ط"},
    {"sh", "ص"}
  };

  private PegonTransliterator() {}

  public static String convert(String input, String mode) {
    if (input == null) return "";
    String trimmed = input.trim();
    if (trimmed.isEmpty()) return "";

    String safeMode = mode != null ? mode : MODE_GUNDUL_MURNI;
    StringBuilder out = new StringBuilder();
    int len = trimmed.length();
    int i = 0;
    while (i < len) {
      if (Character.isWhitespace(trimmed.charAt(i))) {
        while (i < len && Character.isWhitespace(trimmed.charAt(i))) {
          out.append(trimmed.charAt(i));
          i++;
        }
      } else {
        int start = i;
        while (i < len && !Character.isWhitespace(trimmed.charAt(i))) {
          i++;
        }
        String word = trimmed.substring(start, i);
        if (MODE_BERHARAKAT.equals(safeMode)) {
          out.append(convertWordToPegon(word, true));
        } else if (MODE_GUNDUL.equals(safeMode)) {
          out.append(convertWordToPegon(word, false));
        } else {
          out.append(convertWordToPureGundul(word));
        }
      }
    }
    return out.toString();
  }

  public static String getModeLabel(String mode) {
    if (MODE_BERHARAKAT.equals(mode)) return "Berharakat";
    if (MODE_GUNDUL.equals(mode)) return "Gundul Saksi";
    return "Gundul Murni";
  }

  private static String findDigraph(String word, int index) {
    if (index + 2 > word.length()) return null;
    String pair = word.substring(index, index + 2);
    for (String[] entry : DIGRAPH_MAP) {
      if (entry[0].equals(pair)) return entry[1];
    }
    return null;
  }

  private static String mapChar(char ch) {
    switch (ch) {
      case 'a': return "ا";
      case 'b': return "ب";
      case 'c': return "چ";
      case 'd': return "د";
      case 'e': return "ي";
      case 'f': return "ف";
      case 'g': return "ڮ";
      case 'h': return "ه";
      case 'i': return "ي";
      case 'j': return "ج";
      case 'k': return "ك";
      case 'l': return "ل";
      case 'm': return "م";
      case 'n': return "ن";
      case 'o': return "و";
      case 'p': return "ڤ";
      case 'q': return "ق";
      case 'r': return "ر";
      case 's': return "س";
      case 't': return "ت";
      case 'u': return "و";
      case 'v': return "ف";
      case 'w': return "و";
      case 'x': return "كس";
      case 'y': return "ي";
      case 'z': return "ز";
      default: return String.valueOf(ch);
    }
  }

  private static String convertWordToPegon(String word, boolean withSaksi) {
    String clean = word.toLowerCase(Locale.ROOT);
    if (clean.isEmpty()) return "";
    StringBuilder result = new StringBuilder();
    int i = 0;
    while (i < clean.length()) {
      char ch = clean.charAt(i);
      if (i == 0 && (ch == 'a' || ch == 'i' || ch == 'u' || ch == 'e' || ch == 'o')) {
        if (ch == 'a') result.append(withSaksi ? "أَ" : "ا");
        else if (ch == 'i' || ch == 'e') result.append(withSaksi ? "إِي" : "اي");
        else result.append(withSaksi ? "أُو" : "او");
        i++;
        continue;
      }

      String digraph = findDigraph(clean, i);
      if (digraph != null) {
        result.append(digraph);
        i += 2;
        continue;
      }

      if (ch == 'ê') {
        if (withSaksi) result.append("ٓ");
        i++;
        continue;
      }

      if (ch == 'a') {
        result.append(withSaksi ? "َا" : "ا");
      } else if (ch == 'i') {
        result.append(withSaksi ? "ِي" : "ي");
      } else if (ch == 'u' || ch == 'o') {
        result.append(withSaksi ? "ُو" : "و");
      } else if (ch == 'e') {
        result.append(withSaksi ? "َي" : "ي");
      } else {
        result.append(mapChar(ch));
      }
      i++;
    }
    return result.toString();
  }

  private static String convertWordToPureGundul(String word) {
    String clean = word.toLowerCase(Locale.ROOT);
    if (clean.isEmpty()) return "";
    StringBuilder result = new StringBuilder();
    int i = 0;
    while (i < clean.length()) {
      char ch = clean.charAt(i);
      if (i == 0 && (ch == 'a' || ch == 'i' || ch == 'u' || ch == 'e' || ch == 'o' || ch == 'ê')) {
        result.append("ا");
        i++;
        continue;
      }

      String digraph = findDigraph(clean, i);
      if (digraph != null) {
        result.append(digraph);
        i += 2;
        continue;
      }

      if (ch == 'a' || ch == 'i' || ch == 'u' || ch == 'e' || ch == 'o' || ch == 'ê') {
        i++;
        continue;
      }

      result.append(mapChar(ch));
      i++;
    }
    return result.toString();
  }
}
