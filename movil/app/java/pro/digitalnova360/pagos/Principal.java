package pro.digitalnova360.pagos;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.ComponentName;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.res.ColorStateList;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.PowerManager;
import android.provider.Settings;
import android.text.InputType;
import android.text.format.DateUtils;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.widget.Button;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.Switch;
import android.widget.TextView;
import java.util.List;

/** Una sola pantalla: qué falta configurar, qué apps se leen y qué se envió. */
public final class Principal extends Activity {
    private static final int TINTA = 0xFF0B0D12, HOJA = 0xFF161A24, CLARO = 0xFFEEF1F6, SUAVE = 0xFFA3ABBA,
            AZUL = 0xFF1F4DFF, GRIS = 0xFF2A3040, BIEN = 0xFF73DBA9, ALERTA = 0xFFF2C078;

    private Ajustes ajustes;
    private LinearLayout lista;
    private String direccion = "";
    private String clave = "";
    private String mensaje = "";

    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        ajustes = new Ajustes(this);
        ScrollView marco = new ScrollView(this);
        marco.setFillViewport(true);
        marco.setBackgroundColor(TINTA);
        lista = new LinearLayout(this);
        lista.setOrientation(LinearLayout.VERTICAL);
        lista.setPadding(dp(20), dp(28), dp(20), dp(40));
        // Evita que el teclado se abra solo al entrar
        lista.setFocusableInTouchMode(true);
        marco.addView(lista);
        setContentView(marco);
        recibir(getIntent());
    }

    @Override
    protected void onNewIntent(Intent i) {
        super.onNewIntent(i);
        recibir(i);
        pintar();
    }

    @Override
    protected void onResume() {
        super.onResume();
        pintar();
    }

    /** Un enlace o el instalador rellenan los datos, pero nunca los guardan solos. */
    private void recibir(Intent i) {
        if (i == null) return;
        Uri u = i.getData();
        String d = u != null ? u.getQueryParameter("url") : i.getStringExtra("url");
        String k = u != null ? u.getQueryParameter("clave") : i.getStringExtra("clave");
        if (d == null || k == null) return;
        direccion = d;
        clave = k;
        mensaje = "Revisa la dirección y toca Guardar y probar";
    }

    private void pintar() {
        lista.removeAllViews();
        boolean conexion = ajustes.listo(), acceso = Envio.tieneAcceso(this);
        texto("Nova Pagos", 26, CLARO, true);
        texto(!conexion ? "Falta conectar con la tienda"
                : !acceso ? "Falta el acceso a las notificaciones" : "Leyendo tus pagos", 16, conexion && acceso ? BIEN : ALERTA, false);

        LinearLayout uno = tarjeta((conexion ? "Listo  " : "1  ") + "Conexión con la tienda");
        EditText campoUrl = campo(uno, "Dirección, por ejemplo https://digitalnova360.pro",
                direccion.isEmpty() ? ajustes.direccion() : direccion, false);
        EditText campoClave = campo(uno, conexion ? "Clave guardada, escribe para cambiarla" : "Clave de conexión del panel", clave, true);
        if (!mensaje.isEmpty()) nota(uno, mensaje);
        boton(uno, "Guardar y probar", true, v -> guardar(campoUrl, campoClave));

        LinearLayout dos = tarjeta((acceso ? "Listo  " : "2  ") + "Acceso a las notificaciones");
        nota(dos, "Solo se leen los avisos de Yape, Binance y PayPal, el resto se descarta");
        if (!acceso && Build.VERSION.SDK_INT >= 33)
            nota(dos, "Si el interruptor sale bloqueado, abre Información de la app, toca los tres puntos y elige Permitir ajustes restringidos");
        boton(dos, acceso ? "Ver permiso" : "Dar acceso", !acceso, v -> abrirAcceso());
        if (!acceso) boton(dos, "Información de la app", false,
                v -> abrir(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + getPackageName()))));

        PowerManager energia = getSystemService(PowerManager.class);
        boolean libre = energia.isIgnoringBatteryOptimizations(getPackageName());
        LinearLayout tres = tarjeta((libre ? "Listo  " : "3  ") + "Batería sin restricciones");
        if (!libre) {
            nota(tres, "Evita que el teléfono detenga la lectura con la pantalla apagada");
            boton(tres, "Abrir ajustes de batería", false, v -> abrir(new Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS)));
        }

        LinearLayout apps = tarjeta("Apps de pago");
        for (Fuente f : Fuente.values()) {
            Switch s = new Switch(this);
            s.setText(f.nombre + (instalada(f) ? "" : ", no instalada"));
            s.setTextColor(CLARO);
            s.setTextSize(16);
            s.setMinHeight(dp(48));
            s.setChecked(ajustes.activa(f));
            s.setOnCheckedChangeListener((v, si) -> ajustes.activar(f, si));
            apps.addView(s, ancho());
        }

        List<Cola.Aviso> avisos = Cola.de(this).ultimos();
        LinearLayout historial = tarjeta("Últimos avisos");
        if (avisos.isEmpty()) nota(historial, "Aquí verás cada pago que llegue");
        boolean oculto = false;
        for (Cola.Aviso a : avisos) {
            oculto |= a.estado.equals("oculto");
            nota(historial, Fuente.nombreDe(a.app) + ", " + DateUtils.getRelativeTimeSpanString(a.hora) + ", " + a.estado);
        }
        if (oculto) nota(historial, "Android ocultó el contenido de un aviso, ejecuta el instalador por cable o desactiva Notificaciones mejoradas en Ajustes").setTextColor(ALERTA);
    }

    private void guardar(EditText campoUrl, EditText campoClave) {
        direccion = Ajustes.limpia(campoUrl.getText().toString());
        clave = campoClave.getText().toString().trim();
        if (!Ajustes.permitida(direccion)) {
            mensaje = "Usa la dirección https de tu tienda en " + String.join(" o ", Ajustes.DOMINIOS);
            pintar();
            return;
        }
        String nueva = clave.isEmpty() ? ajustes.clave() : clave;
        if (nueva.isEmpty()) {
            mensaje = "Pega la clave que genera el panel en Pagos";
            pintar();
            return;
        }
        mensaje = "Probando conexión";
        pintar();
        String destino = direccion;
        Envio.HILO.execute(() -> {
            String resultado;
            try {
                ajustes.conectar(destino, nueva);
                Envio.Respuesta r = Envio.estado(getApplicationContext());
                resultado = r.bien() ? "Conectado con " + Uri.parse(destino).getHost()
                        : r.codigo == 401 ? "La clave no coincide, genera una nueva en el panel"
                        : "La tienda respondió con el código " + r.codigo;
                if (r.bien()) {
                    Tarea.programar(getApplicationContext());
                    Envio.vaciar(getApplicationContext());
                }
            } catch (Exception e) {
                resultado = "No se pudo llegar a la tienda, revisa la dirección y tu internet";
            }
            String fin = resultado;
            runOnUiThread(() -> {
                clave = "";
                mensaje = fin;
                pintar();
            });
        });
    }

    private void abrirAcceso() {
        if (Build.VERSION.SDK_INT >= 30) {
            Intent detalle = new Intent(Settings.ACTION_NOTIFICATION_LISTENER_DETAIL_SETTINGS)
                    .putExtra(Settings.EXTRA_NOTIFICATION_LISTENER_COMPONENT_NAME,
                            new ComponentName(this, Escucha.class).flattenToString());
            try {
                startActivity(detalle);
                return;
            } catch (ActivityNotFoundException e) {
                // algunos fabricantes no incluyen esta pantalla
            }
        }
        abrir(new Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS));
    }

    private void abrir(Intent i) {
        try {
            startActivity(i);
        } catch (ActivityNotFoundException e) {
            mensaje = "Abre Ajustes del teléfono y busca Nova Pagos";
            pintar();
        }
    }

    private boolean instalada(Fuente f) {
        for (String p : f.paquetes)
            try {
                getPackageManager().getPackageInfo(p, 0);
                return true;
            } catch (PackageManager.NameNotFoundException e) {
                // se prueba el siguiente paquete
            }
        return false;
    }

    // ---------- Piezas de interfaz ----------
    private int dp(int n) {
        return Math.round(n * getResources().getDisplayMetrics().density);
    }

    private LinearLayout.LayoutParams ancho() {
        return new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
    }

    private GradientDrawable fondo(int color) {
        GradientDrawable g = new GradientDrawable();
        g.setColor(color);
        g.setCornerRadius(dp(12));
        return g;
    }

    private TextView texto(String t, int tam, int color, boolean fuerte) {
        TextView v = new TextView(this);
        v.setText(t);
        v.setTextSize(tam);
        v.setTextColor(color);
        if (fuerte) v.setTypeface(Typeface.DEFAULT_BOLD);
        lista.addView(v, ancho());
        return v;
    }

    private LinearLayout tarjeta(String titulo) {
        LinearLayout t = new LinearLayout(this);
        t.setOrientation(LinearLayout.VERTICAL);
        t.setPadding(dp(16), dp(14), dp(16), dp(14));
        t.setBackground(fondo(HOJA));
        TextView v = new TextView(this);
        v.setText(titulo);
        v.setTextSize(17);
        v.setTextColor(CLARO);
        v.setTypeface(Typeface.DEFAULT_BOLD);
        t.addView(v, ancho());
        LinearLayout.LayoutParams p = ancho();
        p.topMargin = dp(14);
        lista.addView(t, p);
        return t;
    }

    private TextView nota(LinearLayout en, String t) {
        TextView v = new TextView(this);
        v.setText(t);
        v.setTextSize(14);
        v.setTextColor(SUAVE);
        v.setPadding(0, dp(6), 0, 0);
        en.addView(v, ancho());
        return v;
    }

    private EditText campo(LinearLayout en, String ayuda, String valor, boolean secreto) {
        EditText e = new EditText(this);
        e.setHint(ayuda);
        e.setText(valor);
        e.setTextColor(CLARO);
        e.setHintTextColor(SUAVE);
        e.setTextSize(15);
        e.setSingleLine(true);
        e.setMinHeight(dp(48));
        e.setInputType(InputType.TYPE_CLASS_TEXT | (secreto ? InputType.TYPE_TEXT_VARIATION_PASSWORD : InputType.TYPE_TEXT_VARIATION_URI));
        // El tipo contraseña cambia la letra a monoespaciada
        e.setTypeface(Typeface.DEFAULT);
        en.addView(e, ancho());
        return e;
    }

    private void boton(LinearLayout en, String t, boolean principal, View.OnClickListener alTocar) {
        Button b = new Button(this);
        b.setText(t);
        b.setAllCaps(false);
        b.setTextSize(15);
        b.setGravity(Gravity.CENTER);
        b.setTextColor(CLARO);
        b.setBackground(fondo(principal ? AZUL : GRIS));
        b.setBackgroundTintList((ColorStateList) null);
        b.setOnClickListener(alTocar);
        LinearLayout.LayoutParams p = ancho();
        p.topMargin = dp(10);
        en.addView(b, p);
    }

}
