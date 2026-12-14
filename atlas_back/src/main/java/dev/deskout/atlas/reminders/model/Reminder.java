package dev.deskout.atlas.reminders.model;

import dev.deskout.atlas.core.common.model.Core;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.LocalDateTime;
import java.time.OffsetDateTime;

@Getter
@Setter
@NoArgsConstructor
public class Reminder extends Core<Long> {

    @NotBlank(message = "Escribe qué hay que recordar.")
    @Size(max = 500, message = "El recordatorio no puede pasar de 500 caracteres.")
    private String text;

    /** Hora local de quien usa Atlas */
    @NotNull(message = "La fecha y hora son obligatorias.")
    private LocalDateTime remindAt;

    private ReminderRepeat repeatMode = ReminderRepeat.NONE;

    /** Enlace opcional: como mucho uno */
    private Long taskId;
    private Long personId;
    private Long oneOnOneId;

    private boolean done;

    /** Solo lectura */
    private OffsetDateTime notifiedAt;
    /** Qué enlaza: "API-12 · Título", "Ana", "1:1 con Ana · 14/12/2026" */
    private String linkLabel;
    /** La persona del 1:1 enlazado, para abrir su historial */
    private Long oneOnOnePersonId;
    private OffsetDateTime createdAt;
}
