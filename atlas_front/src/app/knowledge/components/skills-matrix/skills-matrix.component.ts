import { CdkDrag, CdkDragDrop, CdkDropList, moveItemInArray } from '@angular/cdk/drag-drop';
import { ChangeDetectionStrategy, Component, OnInit, computed, signal } from '@angular/core';
import { IconComponent } from '../../../@core/components/icon/icon.component';
import { PageHeaderComponent } from '../../../@core/components/page-header/page-header.component';
import { TabsComponent } from '../../../@core/components/tabs/tabs.component';
import { DialogService } from '../../../@core/services/dialog.service';
import { ToastService } from '../../../@core/services/toast.service';
import { errorMessage } from '../../../@core/utils/http-error';
import { LEVEL_LABELS, Skill, SkillMatrix } from '../../model/knowledge';
import { KnowledgeService } from '../../service/knowledge.service';
import { SkillFormComponent } from '../skill-form/skill-form.component';

export const KNOWLEDGE_TABS = [
  { path: '/conocimiento', label: 'Matriz' },
  { path: '/formacion', label: 'Plan de formación' },
];

interface Picking {
  personId: number;
  personName: string;
  skill: Skill;
  level: number;
}

@Component({
  selector: 'app-skills-matrix',
  imports: [CdkDropList, CdkDrag, IconComponent, PageHeaderComponent, TabsComponent, SkillFormComponent],
  templateUrl: './skills-matrix.component.html',
  styleUrl: './skills-matrix.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SkillsMatrixComponent implements OnInit {
  tabs = KNOWLEDGE_TABS;
  matrix = signal<SkillMatrix | null>(null);
  editing = signal<Skill | null | undefined>(undefined);
  picking = signal<Picking | null>(null);

  levelLabels = LEVEL_LABELS;
  levelsList = [1, 2, 3, 4, 5];

  private levelMap = computed(() => {
    const map = new Map<string, number>();
    this.matrix()?.levels.forEach((l) => map.set(`${l.personId}:${l.skillId}`, l.level));
    return map;
  });

  private goalMap = computed(() => {
    const map = new Map<string, number>();
    this.matrix()?.goals.forEach((g) => map.set(`${g.personId}:${g.skillId}`, g.targetLevel));
    return map;
  });

  categories = computed(() => [
    ...new Set((this.matrix()?.skills ?? []).map((s) => s.category).filter((c): c is string => !!c)),
  ]);

  constructor(
    private service: KnowledgeService,
    private dialogs: DialogService,
    private toasts: ToastService,
  ) {}

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.service.matrix().subscribe((m) => this.matrix.set(m));
  }

  level(personId: number, skillId: number): number {
    return this.levelMap().get(`${personId}:${skillId}`) ?? 0;
  }

  goal(personId: number, skillId: number): number | undefined {
    return this.goalMap().get(`${personId}:${skillId}`);
  }

  risk(skill: Skill): 'none' | 'one' | 'ok' {
    const n = skill.experts?.length ?? 0;
    return n === 0 ? 'none' : n === 1 ? 'one' : 'ok';
  }

  pick(person: { id: number; name: string }, skill: Skill): void {
    this.picking.set({ personId: person.id, personName: person.name, skill, level: this.level(person.id, skill.id!) });
  }

  setLevel(level: number): void {
    const p = this.picking();
    if (!p) {
      return;
    }
    this.picking.set(null);
    this.service.setLevel({ personId: p.personId, skillId: p.skill.id!, level }).subscribe({
      next: () => this.load(),
      error: (err) => this.toasts.error(errorMessage(err)),
    });
  }

  /** Suelta una skill arrastrada: se reordena al momento y se guarda el nuevo orden */
  drop(event: CdkDragDrop<Skill[]>): void {
    const m = this.matrix();
    if (!m || event.previousIndex === event.currentIndex) {
      return;
    }
    const skills = [...m.skills];
    moveItemInArray(skills, event.previousIndex, event.currentIndex);
    this.matrix.set({ ...m, skills });
    this.service.reorderSkills(skills.map((s) => s.id!)).subscribe({
      error: (err) => {
        this.toasts.error(errorMessage(err));
        this.load();
      },
    });
  }

  onSaved(): void {
    this.editing.set(undefined);
    this.load();
  }

  async remove(skill: Skill): Promise<void> {
    const ok = await this.dialogs.confirm({
      title: `¿Borrar «${skill.name}»?`,
      message: 'Se borran también los niveles y los objetivos de formación de esta skill.',
      acceptText: 'Borrar',
      danger: true,
    });
    if (ok) {
      this.service.deleteSkill(skill.id!).subscribe({
        next: () => {
          this.editing.set(undefined);
          this.load();
        },
        error: (err) => this.toasts.error(errorMessage(err)),
      });
    }
  }
}
