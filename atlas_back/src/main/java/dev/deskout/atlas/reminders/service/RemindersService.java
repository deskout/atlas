package dev.deskout.atlas.reminders.service;

import dev.deskout.atlas.core.common.exceptions.BadRequestException;
import dev.deskout.atlas.core.common.exceptions.NotFoundException;
import dev.deskout.atlas.reminders.mapper.ReminderMapper;
import dev.deskout.atlas.reminders.model.Reminder;
import dev.deskout.atlas.reminders.model.ReminderRepeat;
import lombok.AllArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;
import java.util.stream.Stream;

/**
 * Recordatorios. Las horas son locales: {@code now} lo manda quien pregunta (la web o Atlas.app), así
 * da igual la zona horaria del contenedor.
 */
@Service
@AllArgsConstructor
public class RemindersService {

    private final ReminderMapper reminderMapper;

    public List<Reminder> getAll(boolean includeDone) {
        return reminderMapper.findAll(includeDone);
    }

    public Reminder getById(Long id) {
        Reminder reminder = reminderMapper.findById(id);
        if (reminder == null) {
            throw new NotFoundException("El recordatorio no existe.");
        }
        return reminder;
    }

    /** Los que ya tocan y aún no se habían avisado; quedan marcados para no avisar dos veces */
    @Transactional
    public List<Reminder> notifyDue(LocalDateTime now) {
        List<Long> ids = reminderMapper.markDue(now);
        return ids.isEmpty() ? List.of() : reminderMapper.findByIds(ids);
    }

    @Transactional
    public Reminder create(Reminder reminder) {
        normalize(reminder);
        reminderMapper.insert(reminder);
        return getById(reminder.getId());
    }

    @Transactional
    public Reminder update(Long id, Reminder reminder) {
        getById(id);
        reminder.setId(id);
        normalize(reminder);
        reminderMapper.update(reminder);
        return getById(id);
    }

    /** Hecho: si se repite, pasa a la siguiente vez; si no, queda hecho */
    @Transactional
    public Reminder done(Long id, LocalDateTime now) {
        Reminder reminder = getById(id);
        LocalDateTime next = reminder.getRepeatMode().nextAfter(reminder.getRemindAt(), now);
        if (next == null) {
            reminderMapper.markDone(id);
        } else {
            reminderMapper.reschedule(id, next);
        }
        return getById(id);
    }

    /** Posponer: vuelve a avisar a esa hora */
    @Transactional
    public Reminder snooze(Long id, LocalDateTime until) {
        getById(id);
        reminderMapper.reschedule(id, until);
        return getById(id);
    }

    @Transactional
    public void delete(Long id) {
        getById(id);
        reminderMapper.delete(id);
    }

    private void normalize(Reminder r) {
        r.setText(r.getText() == null ? "" : r.getText().trim());
        if (r.getRepeatMode() == null) {
            r.setRepeatMode(ReminderRepeat.NONE);
        }
        long links = Stream.of(r.getTaskId(), r.getPersonId(), r.getOneOnOneId()).filter(x -> x != null).count();
        if (links > 1) {
            throw new BadRequestException("Un recordatorio enlaza como mucho una cosa.");
        }
    }
}
