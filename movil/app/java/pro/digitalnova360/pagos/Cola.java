package pro.digitalnova360.pagos;

import android.content.ContentValues;
import android.content.Context;
import android.database.Cursor;
import android.database.sqlite.SQLiteDatabase;
import android.database.sqlite.SQLiteOpenHelper;
import java.util.ArrayList;
import java.util.List;

/** Guarda cada aviso antes de enviarlo, así no se pierde ninguno sin internet o al reiniciar. */
final class Cola extends SQLiteOpenHelper {
    static final String PENDIENTE = "pendiente";
    private static Cola unica;

    static final class Aviso {
        String id;
        String app;
        String titulo;
        String texto;
        String estado;
        long hora;
    }

    static synchronized Cola de(Context c) {
        if (unica == null) unica = new Cola(c.getApplicationContext());
        return unica;
    }

    private Cola(Context c) {
        super(c, "avisos.db", null, 1);
    }

    @Override
    public void onCreate(SQLiteDatabase db) {
        db.execSQL("CREATE TABLE avisos(id TEXT PRIMARY KEY, app TEXT, titulo TEXT, texto TEXT, hora INTEGER, estado TEXT)");
    }

    @Override
    public void onUpgrade(SQLiteDatabase db, int antes, int ahora) {}

    /** Devuelve falso si el aviso ya estaba registrado. */
    boolean agregar(String id, Fuente f, String titulo, String texto, long hora) {
        ContentValues v = new ContentValues();
        v.put("id", id);
        v.put("app", f.id);
        v.put("titulo", titulo);
        v.put("texto", texto);
        v.put("hora", hora);
        v.put("estado", PENDIENTE);
        return getWritableDatabase().insertWithOnConflict("avisos", null, v, SQLiteDatabase.CONFLICT_IGNORE) != -1;
    }

    /** Una vez enviado se borra el contenido y queda solo el resultado. */
    void cerrar(String id, String estado) {
        ContentValues v = new ContentValues();
        v.put("estado", estado);
        v.put("titulo", "");
        v.put("texto", "");
        getWritableDatabase().update("avisos", v, "id=?", new String[] {id});
    }

    List<Aviso> pendientes() {
        return leer("SELECT * FROM avisos WHERE estado='" + PENDIENTE + "' ORDER BY hora LIMIT 50");
    }

    List<Aviso> ultimos() {
        return leer("SELECT * FROM avisos ORDER BY hora DESC LIMIT 15");
    }

    void limpiar() {
        String limite = String.valueOf(System.currentTimeMillis() - 30L * 24 * 3600 * 1000);
        getWritableDatabase().delete("avisos", "estado<>? AND hora<?", new String[] {PENDIENTE, limite});
    }

    private List<Aviso> leer(String sql) {
        List<Aviso> lista = new ArrayList<>();
        try (Cursor c = getReadableDatabase().rawQuery(sql, null)) {
            while (c.moveToNext()) {
                Aviso a = new Aviso();
                a.id = c.getString(0);
                a.app = c.getString(1);
                a.titulo = c.getString(2);
                a.texto = c.getString(3);
                a.hora = c.getLong(4);
                a.estado = c.getString(5);
                lista.add(a);
            }
        }
        return lista;
    }
}
