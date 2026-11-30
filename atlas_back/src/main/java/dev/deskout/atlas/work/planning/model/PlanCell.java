package dev.deskout.atlas.work.planning.model;

import com.fasterxml.jackson.annotation.JsonIgnore;
import lombok.Getter;
import lombok.Setter;

import java.util.ArrayList;
import java.util.List;

@Getter
@Setter
public class PlanCell {
    /** yyyy-MM-dd del lunes, LATER (después del horizonte) o NO_DATE (sin fecha límite) */
    private String key;
    private double assigned;
    private double capacity;
    private List<PlanTask> tasks = new ArrayList<>();

    public PlanCell(String key) {
        this.key = key;
    }

    /** Porcentaje de carga; null si no hay capacidad */
    public Double getOccupancy() {
        return capacity > 0 ? Math.round(assigned / capacity * 1000) / 10.0 : null;
    }

    @JsonIgnore
    public boolean isOverloaded() {
        return capacity > 0 ? assigned > capacity + 0.01 : assigned > 0.01;
    }

    public void add(Long taskId, String label, double hours) {
        assigned += hours;
        tasks.add(new PlanTask(taskId, label, Math.round(hours * 10) / 10.0));
    }
}
