package pro.digitalnova360.pagos;

import android.content.Context;
import android.content.SharedPreferences;
import android.net.Uri;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;
import java.nio.charset.StandardCharsets;
import java.security.KeyStore;
import java.util.Arrays;
import java.util.Locale;
import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;

/** Dirección de la tienda, clave de conexión cifrada y apps activas. */
final class Ajustes {
    /** Los avisos solo pueden salir hacia estos dominios o sus subdominios. */
    static final String[] DOMINIOS = {"digitalnova360.pro", "digitalstreaming.pro"};

    private static final String LLAVE = "nova-pagos";
    private final SharedPreferences datos;

    Ajustes(Context c) {
        datos = c.getApplicationContext().getSharedPreferences("ajustes", Context.MODE_PRIVATE);
    }

    static boolean permitida(String direccion) {
        Uri u = Uri.parse(direccion);
        String host = u.getHost();
        if (host == null || u.getUserInfo() != null) return false;
        host = host.toLowerCase(Locale.ROOT);
        if ("http".equals(u.getScheme())) return host.equals("127.0.0.1");
        if (!"https".equals(u.getScheme())) return false;
        for (String d : DOMINIOS) if (host.equals(d) || host.endsWith("." + d)) return true;
        return false;
    }

    static String limpia(String direccion) {
        String d = direccion.trim().replaceAll("/+$", "");
        return d.isEmpty() || d.contains("://") ? d : "https://" + d;
    }

    String direccion() {
        return datos.getString("direccion", "");
    }

    String clave() {
        String guardada = datos.getString("clave", "");
        if (guardada.isEmpty()) return "";
        try {
            byte[] b = Base64.decode(guardada, Base64.NO_WRAP);
            Cipher c = Cipher.getInstance("AES/GCM/NoPadding");
            c.init(Cipher.DECRYPT_MODE, llave(), new GCMParameterSpec(128, Arrays.copyOf(b, 12)));
            return new String(c.doFinal(b, 12, b.length - 12), StandardCharsets.UTF_8);
        } catch (Exception e) {
            return "";
        }
    }

    boolean listo() {
        return permitida(direccion()) && !clave().isEmpty();
    }

    void conectar(String direccion, String clave) throws Exception {
        Cipher c = Cipher.getInstance("AES/GCM/NoPadding");
        c.init(Cipher.ENCRYPT_MODE, llave());
        byte[] texto = c.doFinal(clave.getBytes(StandardCharsets.UTF_8));
        byte[] todo = Arrays.copyOf(c.getIV(), 12 + texto.length);
        System.arraycopy(texto, 0, todo, 12, texto.length);
        datos.edit()
                .putString("direccion", direccion)
                .putString("clave", Base64.encodeToString(todo, Base64.NO_WRAP))
                .apply();
    }

    boolean activa(Fuente f) {
        return datos.getBoolean("app_" + f.id, true);
    }

    void activar(Fuente f, boolean si) {
        datos.edit().putBoolean("app_" + f.id, si).apply();
    }

    private static SecretKey llave() throws Exception {
        KeyStore almacen = KeyStore.getInstance("AndroidKeyStore");
        almacen.load(null);
        if (almacen.containsAlias(LLAVE)) return (SecretKey) almacen.getKey(LLAVE, null);
        KeyGenerator g = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore");
        g.init(new KeyGenParameterSpec.Builder(LLAVE, KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT)
                .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                .build());
        return g.generateKey();
    }
}
