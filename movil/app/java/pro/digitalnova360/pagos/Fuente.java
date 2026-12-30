package pro.digitalnova360.pagos;

/** Las únicas apps cuyos avisos se leen. Cualquier otra se descarta sin mirar su contenido. */
enum Fuente {
    YAPE("yape", "Yape", "com.bcp.innovacxion.yapeapp"),
    BINANCE("binance", "Binance", "com.binance.dev"),
    PAYPAL("paypal", "PayPal", "com.paypal.android.p2pmobile", "com.paypal.merchant.client");

    final String id;
    final String nombre;
    final String[] paquetes;

    Fuente(String id, String nombre, String... paquetes) {
        this.id = id;
        this.nombre = nombre;
        this.paquetes = paquetes;
    }

    static Fuente de(String paquete) {
        for (Fuente f : values())
            for (String p : f.paquetes) if (p.equals(paquete)) return f;
        return null;
    }

    static String nombreDe(String id) {
        for (Fuente f : values()) if (f.id.equals(id)) return f.nombre;
        return id;
    }
}
