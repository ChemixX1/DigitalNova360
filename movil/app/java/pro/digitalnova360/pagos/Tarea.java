package pro.digitalnova360.pagos;

import android.app.job.JobInfo;
import android.app.job.JobParameters;
import android.app.job.JobScheduler;
import android.app.job.JobService;
import android.content.ComponentName;
import android.content.Context;

/** Cada 15 minutos informa el estado del teléfono y reintenta lo que no se pudo enviar. */
public final class Tarea extends JobService {
    private static final int PERIODICA = 1;
    private static final int REINTENTO = 2;

    static void programar(Context c) {
        JobScheduler s = c.getSystemService(JobScheduler.class);
        if (s.getPendingJob(PERIODICA) != null) return;
        s.schedule(base(c, PERIODICA).setPeriodic(15 * 60 * 1000L).setPersisted(true).build());
    }

    static void reintentar(Context c) {
        c.getSystemService(JobScheduler.class).schedule(base(c, REINTENTO)
                .setMinimumLatency(10_000)
                .setBackoffCriteria(30_000, JobInfo.BACKOFF_POLICY_EXPONENTIAL)
                .build());
    }

    private static JobInfo.Builder base(Context c, int id) {
        return new JobInfo.Builder(id, new ComponentName(c, Tarea.class))
                .setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY);
    }

    @Override
    public boolean onStartJob(JobParameters p) {
        Envio.HILO.execute(() -> {
            boolean listo = Envio.vaciar(this);
            if (p.getJobId() == PERIODICA && new Ajustes(this).listo()) {
                try {
                    Envio.estado(this);
                } catch (Exception e) {
                    listo = true; // el siguiente ciclo vuelve a informar
                }
            }
            jobFinished(p, !listo && p.getJobId() == REINTENTO);
        });
        return true;
    }

    @Override
    public boolean onStopJob(JobParameters p) {
        return true;
    }
}
