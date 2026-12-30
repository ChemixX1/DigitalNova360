package pro.digitalnova360.pagos;

import android.app.Notification;
import android.content.ComponentName;
import android.content.Context;
import android.os.Bundle;
import android.service.notification.NotificationListenerService;
import android.service.notification.StatusBarNotification;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;

/** Recibe las notificaciones y guarda solo las de Yape, Binance y PayPal. */
public final class Escucha extends NotificationListenerService {
    @Override
    public void onListenerConnected() {
        Tarea.programar(this);
        StatusBarNotification[] actuales = getActiveNotifications();
        if (actuales != null) for (StatusBarNotification n : actuales) registrar(this, n);
        enviar();
    }

    @Override
    public void onListenerDisconnected() {
        requestRebind(new ComponentName(this, Escucha.class));
    }

    @Override
    public void onNotificationPosted(StatusBarNotification n) {
        if (registrar(this, n)) enviar();
    }

    private void enviar() {
        Context c = getApplicationContext();
        Envio.HILO.execute(() -> {
            if (!Envio.vaciar(c)) Tarea.reintentar(c);
        });
    }

    static boolean registrar(Context c, StatusBarNotification n) {
        Fuente f = Fuente.de(n.getPackageName());
        if (f == null || !new Ajustes(c).activa(f)) return false;
        Notification aviso = n.getNotification();
        if ((aviso.flags & Notification.FLAG_GROUP_SUMMARY) != 0 || n.isOngoing()) return false;
        Bundle b = aviso.extras;
        String titulo = texto(b, Notification.EXTRA_TITLE);
        String largo = texto(b, Notification.EXTRA_BIG_TEXT);
        String contenido = largo.isEmpty() ? texto(b, Notification.EXTRA_TEXT) : largo;
        return Cola.de(c).agregar(huella(n.getKey() + "|" + n.getPostTime() + "|" + titulo + "|" + contenido),
                f, titulo, contenido, n.getPostTime());
    }

    private static String texto(Bundle b, String clave) {
        CharSequence t = b == null ? null : b.getCharSequence(clave);
        return t == null ? "" : t.toString().trim();
    }

    private static String huella(String s) {
        try {
            StringBuilder r = new StringBuilder();
            for (byte x : MessageDigest.getInstance("SHA-256").digest(s.getBytes(StandardCharsets.UTF_8)))
                r.append(String.format("%02x", x));
            return r.toString();
        } catch (Exception e) {
            throw new IllegalStateException(e);
        }
    }
}
