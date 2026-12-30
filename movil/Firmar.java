import com.android.apksig.ApkSigner;
import com.android.apksig.ApkVerifier;
import com.android.apksig.KeyConfig;
import java.io.File;
import java.io.FileInputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.security.KeyStore;
import java.security.PrivateKey;
import java.security.cert.X509Certificate;
import java.util.List;

/** Firma y verifica el APK. Uso: java -cp apksig.jar Firmar.java entrada salida almacen archivoClave */
public class Firmar {
    public static void main(String[] a) throws Exception {
        char[] clave = Files.readString(Path.of(a[3])).trim().toCharArray();
        KeyStore k = KeyStore.getInstance("PKCS12");
        try (FileInputStream f = new FileInputStream(a[2])) {
            k.load(f, clave);
        }
        ApkSigner.SignerConfig firma = new ApkSigner.SignerConfig.Builder("NOVA",
                new KeyConfig.Jca((PrivateKey) k.getKey("nova", clave)), List.of((X509Certificate) k.getCertificate("nova"))).build();
        new ApkSigner.Builder(List.of(firma))
                .setInputApk(new File(a[0]))
                .setOutputApk(new File(a[1]))
                .setV1SigningEnabled(false)
                .setV2SigningEnabled(true)
                .setV3SigningEnabled(true)
                .build()
                .sign();
        ApkVerifier.Result r = new ApkVerifier.Builder(new File(a[1])).build().verify();
        r.getErrors().forEach(e -> System.err.println(e));
        r.getWarnings().forEach(e -> System.err.println(e));
        if (!r.isVerified()) System.exit(1);
        System.out.println("Firma v2 " + r.isVerifiedUsingV2Scheme() + ", v3 " + r.isVerifiedUsingV3Scheme());
    }
}
