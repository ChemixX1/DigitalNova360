package pro.digitalnova360.pagos;

import android.content.ComponentName;
import android.content.Context;
import android.os.Build;
import android.provider.Settings;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import org.json.JSONObject;

/** Envía los avisos pendientes y el estado del teléfono a la tienda. */
final class Envio {
    static final ExecutorService HILO = Executors.newSingleThreadExecutor();

    static final class Respuesta {
        final int codigo;
        final String texto;

        Respuesta(int codigo, String texto) {
            this.codigo = codigo;
            this.texto = texto;
        }

        boolean bien() {
            return codigo == 200;
        }
    }

    private Envio() {}

    /** Devuelve verdadero si no quedó nada por enviar. */
    static synchronized boolean vaciar(Context c) {
        Ajustes ajustes = new Ajustes(c);
        Cola cola = Cola.de(c);
        List<Cola.Aviso> lista = cola.pendientes();
        if (lista.isEmpty()) return true;
        if (!ajustes.listo()) return false;
        for (Cola.Aviso a : lista) {
            try {
                Respuesta r = publicar(ajustes, "pago", new JSONObject()
                        .put("app", a.app)
                        .put("id", a.id)
                        .put("title", a.titulo)
                        .put("text", a.texto)
                        .put("time", a.hora));
                if (r.bien()) cola.cerrar(a.id, new JSONObject(r.texto).optString("state", "enviado"));
                else if (r.codigo == 400) cola.cerrar(a.id, "rechazado");
                else return false;
            } catch (Exception e) {
                return false;
            }
        }
        cola.limpiar();
        return true;
    }

    static Respuesta estado(Context c) throws Exception {
        return publicar(new Ajustes(c), "estado", new JSONObject()
                .put("device", Build.MANUFACTURER + " " + Build.MODEL)
                .put("android", Integer.parseInt(Build.VERSION.RELEASE.split("\\.")[0]))
                .put("access", tieneAcceso(c))
                .put("pending", Cola.de(c).pendientes().size()));
    }

    static boolean tieneAcceso(Context c) {
        String activos = Settings.Secure.getString(c.getContentResolver(), "enabled_notification_listeners");
        if (activos == null) return false;
        ComponentName propio = new ComponentName(c, Escucha.class);
        for (String n : activos.split(":")) if (propio.equals(ComponentName.unflattenFromString(n))) return true;
        return false;
    }

    private static Respuesta publicar(Ajustes ajustes, String ruta, JSONObject cuerpo) throws Exception {
        String base = ajustes.direccion();
        if (!Ajustes.permitida(base)) throw new IllegalStateException("Dirección no permitida");
        HttpURLConnection h = (HttpURLConnection) new URL(base + "/api/hook/" + ruta).openConnection();
        try {
            h.setRequestMethod("POST");
            h.setConnectTimeout(15000);
            h.setReadTimeout(15000);
            // Una redirección podría llevar la clave a otro sitio
            h.setInstanceFollowRedirects(false);
            h.setDoOutput(true);
            h.setRequestProperty("Content-Type", "application/json; charset=utf-8");
            h.setRequestProperty("X-Nova-Key", ajustes.clave());
            try (OutputStream o = h.getOutputStream()) {
                o.write(cuerpo.toString().getBytes(StandardCharsets.UTF_8));
            }
            int codigo = h.getResponseCode();
            InputStream i = codigo < 400 ? h.getInputStream() : h.getErrorStream();
            byte[] datos = new byte[4096];
            int total = 0;
            if (i != null) {
                int n;
                while (total < datos.length && (n = i.read(datos, total, datos.length - total)) > 0) total += n;
                i.close();
            }
            return new Respuesta(codigo, new String(datos, 0, total, StandardCharsets.UTF_8));
        } finally {
            h.disconnect();
        }
    }
}
