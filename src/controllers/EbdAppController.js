import { ApiClient } from "../services/ApiClient.js";
import { LocalStorageService } from "../services/LocalStorageService.js";
import { CsvLessonImporter } from "../services/CsvLessonImporter.js";
import { ACTIVITY_TYPES, Activity } from "../domain/models/Activity.js";
import { Lesson } from "../domain/models/Lesson.js";
import { Room } from "../domain/models/Room.js";
import { LessonAccessPolicy } from "../domain/policies/LessonAccessPolicy.js";

const API_BASE = window.EBD_CONFIG?.apiBase || "";
const SUPABASE_CONFIG = {
  url: window.EBD_CONFIG?.supabaseUrl || "",
  anonKey: window.EBD_CONFIG?.supabaseAnonKey || "",
};
const DEFAULT_AVATAR =
  "data:image/svg+xml," +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100"><rect width="100" height="100" rx="25" fill="#eee9ff"/><circle cx="50" cy="38" r="18" fill="#7457df"/><path d="M18 92c3-23 16-34 32-34s29 11 32 34" fill="#7457df"/></svg>`,
  );

/** Controlador principal da interface Alpine.js. */
export class EbdAppController {
  constructor({
    apiClient = new ApiClient(API_BASE, SUPABASE_CONFIG),
    storageService = new LocalStorageService(),
    lessonImporter = new CsvLessonImporter(),
    lessonAccessPolicy = new LessonAccessPolicy(),
  } = {}) {
    this.apiClient = apiClient;
    this.storageService = storageService;
    this.lessonImporter = lessonImporter;
    this.lessonAccessPolicy = lessonAccessPolicy;
  }

  createViewModel() {
    const controller = this;
    return {
      controller,
      session: null,
      currentUser: {},
      view: "dashboard",
      sidebarOpen: false,
      profileOpen: false,
      notificationOpen: false,
      openFilters: false,
      lessonEditor: false,
      roomEditor: false,
      userEditor: false,
      lessonResultsOpen: false,
      activityPlayerOpen: false,
      selectedLesson: null,
      selectedRoom: null,
      selectedActivity: null,
      activityAnswer: {},
      activityFeedback: [],
      activitySubmitted: false,
      wordSearch: { grid: [], placements: [], selected: [], found: [] },
      busy: false,
      loginError: "",
      registerOpen: false,
      showPassword: false,
      globalSearch: "",
      userSearch: "",
      lessonTab: "all",
      lessonViewMode: "grid",
      roomViewMode: "grid",
      lessonStep: 1,
      newActivityKind: "",
      attendanceOpen: false,
      successBurst: false,
      installPromptEvent: null,
      installDismissed: localStorage.getItem("ebd_install_dismissed") === "1",
      notificationPoller: null,
      toasts: [],
      charts: {},
      defaultAvatar: DEFAULT_AVATAR,
      loginForm: { email: "", password: "" },
      registerForm: {
        name: "",
        email: "",
        password: "",
        confirmPassword: "",
        ageGroup: "",
        birthDate: "",
      },
      passwordForm: { currentPassword: "", newPassword: "", confirmPassword: "" },
      passwordResetRequests: [],
      settings: {
        theme: "light",
        fontSize: 100,
        narration: false,
        reducedMotion: false,
        highContrast: false,
        push: false,
        sound: true,
      },
      filters: { rooms: [], types: [] },
      appliedFilters: { rooms: [], types: [] },
      profileForm: {},
      userForm: {},
      roomForm: {},
      lessonForm: {},
      lessonStudentResults: [],
      submissions: [],
      assessments: [],
      attendances: [],
      lessonSteps: ["Informações", "Mídia", "Atividades", "Publicação"],
      activityTypes: ACTIVITY_TYPES,
      nav: [
        { id: "dashboard", label: "Visão geral", icon: "bi-grid-1x2" },
        {
          id: "lessons",
          label: "Aulas e missões",
          icon: "bi-journal-richtext",
        },
        { id: "rooms", label: "Salas", icon: "bi-people" },
        {
          id: "users",
          label: "Usuários",
          icon: "bi-person-gear",
          roles: ["admin", "teacher"],
        },
        {
          id: "reports",
          label: "Relatórios",
          icon: "bi-bar-chart",
          roles: ["admin", "teacher"],
        },
        { id: "profile", label: "Meu perfil", icon: "bi-person-circle" },
      ],
      notifications: [
        {
          id: 1,
          title: "Nova atividade liberada",
          message: "O quiz “Fruto do Espírito” já pode ser respondido.",
          time: "Agora",
          icon: "bi-unlock",
          read: false,
        },
        {
          id: 2,
          title: "Lição concluída",
          message: "Sua resposta foi registrada com sucesso.",
          time: "Há 2 horas",
          icon: "bi-check-circle",
          read: false,
        },
        {
          id: 3,
          title: "Prazo se aproximando",
          message: "A missão semanal termina no próximo sábado.",
          time: "Ontem",
          icon: "bi-clock",
          read: true,
        },
      ],
      lessons: [
        {
          id: "l1",
          title: "O fruto do Espírito",
          description:
            "Descubra como o Espírito transforma nossas atitudes no dia a dia.",
          room: "EBD Jovens",
          type: "home",
          duration: 20,
          progress: 60,
          dueDate: "2026-07-04",
          color: "#6542c9",
          image:
            "https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?auto=format&fit=crop&w=900&q=75",
          visibility: "public",
          creatorId: "u1",
          creatorName: "Matheus Bonotto",
          activities: [
            Activity.create("Quiz", {
              title: "Revisão",
              instructions: "Marque todas as alternativas corretas.",
              questions: [
                {
                  prompt: "Onde está a lista do fruto do Espírito?",
                  options: [
                    { text: "Gálatas 5", correct: true },
                    { text: "João 3", correct: false },
                    { text: "Salmo 23", correct: false },
                  ],
                },
              ],
            }),
            Activity.create("Complete a frase", {
              title: "Memorização",
              blanks: [
                {
                  prompt: "O fruto do Espírito é ___",
                  answers: ["amor"],
                  caseSensitive: false,
                },
              ],
            }),
            Activity.create("Missão prática", {
              title: "Pratique durante a semana",
              challenge:
                "Escolha uma característica do fruto do Espírito e registre como praticou.",
            }),
          ],
        },
        {
          id: "l2",
          title: "Quem é Jesus?",
          description:
            "Uma jornada pelos evangelhos para conhecer a pessoa e a obra de Cristo.",
          room: "EBD Teen",
          type: "live",
          duration: 60,
          progress: 15,
          dueDate: "2026-06-28",
          color: "#247db6",
          image:
            "https://images.unsplash.com/photo-1504052434569-70ad5836ab65?auto=format&fit=crop&w=900&q=75",
          visibility: "public",
          creatorId: "u2",
          creatorName: "Prof. Ana Martins",
          activities: [
            Activity.create("Caça-versículo", {
              title: "Encontre o texto",
              reference: "João 14:6",
              clue: "Jesus fala sobre caminho, verdade e vida.",
              acceptedAnswers: ["João 14:6", "Joao 14:6"],
            }),
            Activity.create("Verdadeiro ou falso", {
              title: "Afirmações",
              statements: [
                {
                  prompt: "Jesus ensinou que Ele é o caminho.",
                  answer: true,
                },
              ],
            }),
          ],
        },
        {
          id: "l3",
          title: "A oração que transforma",
          description:
            "Pratique a oração bíblica durante a semana e registre seu aprendizado.",
          room: "EBD Adultos",
          type: "home",
          duration: 15,
          progress: 0,
          dueDate: "2026-07-04",
          color: "#1d9460",
          image:
            "https://images.unsplash.com/photo-1490730141103-6cac27aaab94?auto=format&fit=crop&w=900&q=75",
          visibility: "private",
          creatorId: "u2",
          creatorName: "Prof. Ana Martins",
          activities: [
            Activity.create("Reflexão aberta", {
              title: "Aplicação pessoal",
              prompt: "Como a oração tem moldado suas decisões?",
            }),
            Activity.create("Missão prática", {
              title: "Diário de oração",
              challenge: "Registre uma oração respondida ou aprendida.",
            }),
          ],
        },
        {
          id: "l4",
          title: "A criação e o cuidado",
          description:
            "Aprendendo sobre Deus Criador e nossa responsabilidade com o próximo.",
          room: "EBD Infantil",
          type: "home",
          duration: 18,
          progress: 80,
          dueDate: "2026-07-04",
          color: "#d78629",
          image:
            "https://images.unsplash.com/photo-1441974231531-c6227db76b6e?auto=format&fit=crop&w=900&q=75",
          visibility: "public",
          creatorId: "u2",
          creatorName: "Prof. Ana Martins",
          activities: [
            Activity.create("Resposta com imagem", {
              title: "Cuidado na criação",
              prompt: "Envie uma imagem de uma atitude de cuidado.",
            }),
            Activity.create("Ordenar eventos", {
              title: "Sequência da criação",
              items: [
                { text: "Luz", order: 1 },
                { text: "Firmamento", order: 2 },
                { text: "Animais", order: 5 },
              ],
            }),
          ],
        },
      ],
      rooms: [
        {
          id: "r1",
          name: "EBD Infantil",
          age: "6 a 10 anos",
          description: "Aprendizado bíblico visual, lúdico e acompanhado.",
          students: 18,
          lessons: 12,
          extra: 14,
          icon: "bi-balloon",
          avatars: [
            "https://i.pravatar.cc/80?img=5",
            "https://i.pravatar.cc/80?img=6",
            "https://i.pravatar.cc/80?img=7",
          ],
        },
        {
          id: "r2",
          name: "EBD Teen",
          age: "11 a 14 anos",
          description:
            "Discussões, desafios e aplicações para o início da adolescência.",
          students: 15,
          lessons: 10,
          extra: 11,
          icon: "bi-stars",
          avatars: [
            "https://i.pravatar.cc/80?img=8",
            "https://i.pravatar.cc/80?img=9",
            "https://i.pravatar.cc/80?img=10",
          ],
        },
        {
          id: "r3",
          name: "EBD Jovens",
          age: "15 a 25 anos",
          description: "Formação bíblica, comunhão e prática cristã.",
          students: 22,
          lessons: 14,
          extra: 18,
          icon: "bi-lightning-charge",
          avatars: [
            "https://i.pravatar.cc/80?img=11",
            "https://i.pravatar.cc/80?img=12",
            "https://i.pravatar.cc/80?img=13",
          ],
        },
        {
          id: "r4",
          name: "EBD Adultos",
          age: "26+ anos",
          description:
            "Estudo aprofundado, diálogo e crescimento em comunidade.",
          students: 34,
          lessons: 16,
          extra: 30,
          icon: "bi-book",
          avatars: [
            "https://i.pravatar.cc/80?img=14",
            "https://i.pravatar.cc/80?img=15",
            "https://i.pravatar.cc/80?img=16",
          ],
        },
        {
          id: "r5",
          name: "Catecúmenos",
          age: "Novos membros",
          description: "Fundamentos da fé reformada e vida da igreja.",
          students: 12,
          lessons: 9,
          extra: 8,
          icon: "bi-compass",
          avatars: [
            "https://i.pravatar.cc/80?img=17",
            "https://i.pravatar.cc/80?img=18",
            "https://i.pravatar.cc/80?img=19",
          ],
        },
      ],
      users: [
        {
          id: "u1",
          name: "Matheus Bonotto",
          email: "admin@ipv.com.br",
          role: "admin",
          room: "Todas as salas",
          lastAccess: "Hoje, 18:42",
          avatar: "https://i.pravatar.cc/100?img=12",
        },
        {
          id: "u2",
          name: "Prof. Ana Martins",
          email: "ana@ipv.com.br",
          role: "teacher",
          room: "EBD Infantil",
          lastAccess: "Hoje, 17:30",
          avatar: "https://i.pravatar.cc/100?img=47",
        },
        {
          id: "u3",
          name: "Lucas Ferreira",
          email: "lucas@example.com",
          role: "student",
          room: "EBD Jovens",
          lastAccess: "Ontem, 21:12",
          avatar: "https://i.pravatar.cc/100?img=33",
        },
        {
          id: "u4",
          name: "Mariana Souza",
          email: "mariana@example.com",
          role: "student",
          room: "EBD Jovens",
          lastAccess: "Ontem, 19:04",
          avatar: "https://i.pravatar.cc/100?img=45",
        },
      ],
      students: [
        {
          id: 1,
          name: "Lucas Ferreira",
          present: true,
          grade: "9,2",
          attendance: 92,
          missions: 7,
          avatar: "https://i.pravatar.cc/80?img=33",
        },
        {
          id: 2,
          name: "Mariana Souza",
          present: true,
          grade: "8,8",
          attendance: 88,
          missions: 8,
          avatar: "https://i.pravatar.cc/80?img=45",
        },
        {
          id: 3,
          name: "Gabriel Lima",
          present: false,
          grade: "7,9",
          attendance: 79,
          missions: 6,
          avatar: "https://i.pravatar.cc/80?img=15",
        },
        {
          id: 4,
          name: "Sofia Alves",
          present: true,
          grade: "9,5",
          attendance: 96,
          missions: 8,
          avatar: "https://i.pravatar.cc/80?img=23",
        },
        {
          id: 5,
          name: "Rafael Costa",
          present: false,
          grade: "8,1",
          attendance: 83,
          missions: 7,
          avatar: "https://i.pravatar.cc/80?img=52",
        },
      ],
      liveActivities: [
        {
          id: 1,
          title: "Pergunta de abertura",
          kind: "Reflexão em grupo",
          instructions:
            "Em uma frase, diga o que você entende por fruto do Espírito.",
          enabled: true,
        },
        {
          id: 2,
          title: "Encontre o texto bíblico",
          kind: "Caça-versículo",
          instructions:
            "Localize Gálatas 5:22–23 e identifique cada característica mencionada.",
          enabled: false,
        },
        {
          id: 3,
          title: "Aplicação da semana",
          kind: "Missão prática",
          instructions:
            "Escolha uma atitude para praticar durante a semana e registre uma evidência.",
          enabled: false,
        },
      ],
      stats: {
        completed: 12,
        average: "8,9",
        attendance: 91,
        present: 11,
        pending: 3,
        streak: 6,
      },
      async init() {
        this.loadSettings();
        window.addEventListener("beforeinstallprompt", (event) => {
          event.preventDefault();
          this.installPromptEvent = event;
        });
        const saved = localStorage.getItem("ebd_session");
        if (saved) {
          this.session = JSON.parse(saved);
          const authRole = this.normalizedRole(
            this.session.user?.authRole || this.session.user?.role,
          );
          this.session.user = {
            ...this.session.user,
            role: authRole,
            authRole,
          };
          this.currentUser = this.session.user;
          this.profileForm = { ...this.currentUser };
          if (this.session.token !== "demo-token" && controller.apiClient.isConfigured) {
            try {
              this.enterRemoteMode();
              const profile = await controller.apiClient.getProfile(
                this.session.token,
                this.currentUser.id,
              );
              const profileRole = this.normalizedRole(profile?.role || this.currentRole);
              this.session.user = {
                ...this.session.user,
                name: profile?.name || this.session.user.name,
                email: profile?.email || this.session.user.email,
                room: profile?.room || this.session.user.room,
                roomIds: profile?.room_ids || this.session.user.roomIds || [],
                ageGroup: profile?.age_group || this.session.user.ageGroup || "",
                birthDate: profile?.birth_date || this.session.user.birthDate || "",
                avatar: profile?.avatar || this.session.user.avatar,
                role: profileRole,
                authRole: profileRole,
              };
              this.currentUser = this.session.user;
              this.profileForm = { ...this.currentUser };
              await this.loadRemoteRecords();
              this.startNotificationPolling();
            } catch (error) {
              this.loginError = error.message;
              this.logout();
            }
          } else {
            this.selectedRoom =
              this.rooms.find((room) => room.name === this.currentUser.room) ||
              this.rooms[0] ||
              null;
            this.refreshStats();
          }
          this.$nextTick(() => this.renderCharts());
        }
        if ("serviceWorker" in navigator)
          navigator.serviceWorker.register("./sw.js").catch(console.warn);
        this.$nextTick(() => this.initTooltips());
      },
      get showInstallBanner() {
        return Boolean(
          this.session &&
            !this.installDismissed &&
            !this.isStandaloneApp &&
            (this.installPromptEvent || this.isMobileDevice),
        );
      },
      get isStandaloneApp() {
        return Boolean(
          window.matchMedia("(display-mode: standalone)").matches ||
            window.navigator.standalone,
        );
      },
      get isMobileDevice() {
        return /Android|iPhone|iPad|iPod/i.test(window.navigator.userAgent);
      },
      get visibleNav() {
        return this.nav.filter(
          (i) => !i.roles || i.roles.includes(this.currentRole),
        );
      },
      get canManage() {
        return ["admin", "teacher"].includes(this.currentRole);
      },
      get isAdmin() {
        return this.currentRole === "admin";
      },
      get isStudent() {
        return this.currentRole === "student";
      },
      get currentRole() {
        return this.normalizedRole(
          this.session?.user?.authRole ||
            this.currentUser?.authRole ||
            this.session?.user?.role ||
            this.currentUser?.role,
        );
      },
      get visibleRooms() {
        if (this.currentRole === "teacher") {
          const roomIds = this.userRoomIds(this.currentUser);
          if (roomIds.length)
            return this.rooms.filter((room) => this.roomMatchesUser(room, this.currentUser));
        }
        if (this.currentRole === "student")
          return this.rooms.filter((room) => this.roomAllowedForStudent(room));
        return this.rooms;
      },
      get activeRoom() {
        return this.selectedRoom || this.visibleRooms[0] || null;
      },
      get roomLessons() {
        if (!this.activeRoom) return [];
        return this.filteredLessons.filter(
          (lesson) =>
            lesson.room === this.activeRoom.name ||
            lesson.roomId === this.activeRoom.id,
        );
      },
      get roomStudents() {
        if (!this.activeRoom) return [];
        return this.students.filter((student) =>
          this.roomMatchesUser(this.activeRoom, student),
        );
      },
      studentIsOnline(student) {
        return this.attendances.some(
          (item) =>
            item.userId === student.id &&
            item.type === "room_join" &&
            (!this.activeRoom ||
              item.room === this.activeRoom.name ||
              item.roomId === this.activeRoom.id),
        );
      },
      get currentAttendanceState() {
        const lesson = this.currentLiveLesson;
        if (!lesson) return null;
        return this.attendances.find(
          (item) => item.lessonId === lesson.id && item.type === "call_open",
        );
      },
      get isAttendanceOpen() {
        return Boolean(this.currentAttendanceState?.open || this.currentLiveLesson?.attendanceOpen);
      },
      studentPresenceState(userId, lesson = this.currentLiveLesson) {
        if (!lesson || !userId) return null;
        return this.attendances.find(
          (item) => item.lessonId === lesson.id && item.userId === userId,
        );
      },
      studentPresenceLabel(student) {
        const state = this.studentPresenceState(student.id);
        if (state?.teacherValidatedAt) return "Validado pelo professor";
        if (state?.studentConfirmedAt) return "Aluno marcou presença";
        if (this.studentIsOnline(student)) return "Entrou na sala";
        return "Ainda não entrou";
      },
      studentPresenceOk(student) {
        const state = this.studentPresenceState(student.id);
        return Boolean(state?.teacherValidatedAt || state?.studentConfirmedAt || this.studentIsOnline(student));
      },
      get liveLessons() {
        return this.lessons.filter(
          (lesson) => this.canViewLesson(lesson) && lesson.type === "live",
        );
      },
      liveLessonsForRoom(room) {
        if (!room) return [];
        return this.liveLessons.filter(
          (lesson) => lesson.room === room.name || lesson.roomId === room.id,
        );
      },
      roomIsLive(room) {
        return this.liveLessonsForRoom(room).length > 0;
      },
      get currentLiveLesson() {
        return (
          this.selectedLesson?.type === "live"
            ? this.selectedLesson
            : this.liveLessons[0]
        );
      },
      get currentLiveActivities() {
        const activities = this.currentLiveLesson?.activities || [];
        return activities.length ? activities : this.liveActivities;
      },
      get roomFilterOptions() {
        return this.rooms.map((room) => room.name);
      },
      get unreadCount() {
        return this.notifications.filter((n) => !n.read).length;
      },
      get activeFilters() {
        return [...this.appliedFilters.rooms, ...this.appliedFilters.types];
      },
      get greeting() {
        const h = new Date().getHours();
        return h < 12 ? "BOM DIA" : h < 18 ? "BOA TARDE" : "BOA NOITE";
      },
      get dashboardTitle() {
        return this.isStudent
          ? `Olá, ${this.currentUser.name?.split(" ")[0] || "aluno"}!`
          : "Painel de acompanhamento";
      },
      get dashboardSubtitle() {
        return this.isStudent
          ? "Continue sua jornada e veja o que está disponível hoje."
          : "Acompanhe aulas, participação e desempenho em um só lugar.";
      },
      get filteredLessons() {
        return this.lessons.filter(
          (l) =>
            this.canViewLesson(l) &&
            (this.lessonTab === "all" || l.type === this.lessonTab) &&
            (!this.globalSearch ||
              `${l.title} ${l.room} ${l.creatorName || ""}`
                .toLowerCase()
                .includes(this.globalSearch.toLowerCase())) &&
            (!this.appliedFilters.rooms.length ||
              this.appliedFilters.rooms.includes(l.room)) &&
            (!this.appliedFilters.types.length ||
              this.appliedFilters.types.includes(
                l.type === "live" ? "Ao vivo" : "Lição de casa",
              )),
        );
      },
      get filteredUsers() {
        return this.users.filter(
          (u) =>
            !this.userSearch ||
            `${u.name} ${u.email}`
              .toLowerCase()
              .includes(this.userSearch.toLowerCase()),
        );
      },
      get lessonResultStats() {
        const total = this.lessonStudentResults.length || 1;
        const graded = this.lessonStudentResults.filter(
          (s) => s.gradeValue !== "" && s.gradeValue != null,
        );
        return {
          participation: Math.round(
            (this.lessonStudentResults.filter((s) => s.evidence).length /
              total) *
              100,
          ),
          average: graded.length
            ? (
                graded.reduce((a, s) => a + Number(s.gradeValue), 0) /
                graded.length
              ).toFixed(1)
            : "—",
          present: this.lessonStudentResults.filter((s) => s.present).length,
          deliveries: this.lessonStudentResults.filter((s) => s.evidence)
            .length,
        };
      },
      canViewLesson(lesson) {
        if (this.currentRole === "admin") return true;
        if (this.currentRole === "teacher")
          return (
            lesson.visibility !== "private" ||
            lesson.creatorId === this.currentUser.id ||
            this.visibleRooms.some(
              (room) => room.name === lesson.room || room.id === lesson.roomId,
            )
          );
        if (this.currentRole === "student")
          return (
            lesson.published !== false &&
            this.visibleRooms.some(
              (room) => room.name === lesson.room || room.id === lesson.roomId,
            )
          );
        return false;
      },
      userRoomIds(user = this.currentUser) {
        const ids = Array.isArray(user?.roomIds)
          ? user.roomIds
          : Array.isArray(user?.room_ids)
            ? user.room_ids
            : [];
        return [...new Set([...ids, user?.room, user?.roomId].filter(Boolean))];
      },
      roomAgeGroups(room) {
        const groups = Array.isArray(room?.ageGroups) ? room.ageGroups : [];
        return [
          ...groups,
          room?.ageGroup,
          room?.age,
        ]
          .filter(Boolean)
          .map((value) => String(value).toLowerCase().trim());
      },
      roomHasOpenAge(room) {
        const groups = this.roomAgeGroups(room);
        if (!groups.length) return true;
        return groups.some((group) =>
          ["livre", "geral", "sem restricao", "sem restrição", "catecumeno", "catecúmeno", "catecumenos", "catecúmenos"].includes(group),
        );
      },
      roomMatchesUser(room, user = this.currentUser) {
        const ids = this.userRoomIds(user);
        return ids.includes(room?.id) || ids.includes(room?.name);
      },
      roomAllowedForStudent(room) {
        if (this.roomMatchesUser(room, this.currentUser)) return true;
        if (this.roomHasOpenAge(room)) return true;
        const ageGroup = String(this.currentUser.ageGroup || "").toLowerCase().trim();
        return Boolean(ageGroup && this.roomAgeGroups(room).includes(ageGroup));
      },
      notificationAppliesToUser(note) {
        if (!note) return false;
        if (this.canManage) return true;
        if (note.role && note.role !== this.currentRole) return false;
        const room = this.rooms.find(
          (item) => item.id === note.roomId || item.name === note.room,
        );
        if (!room) return true;
        return this.roomAllowedForStudent(room);
      },
      lessonTooltip(lesson) {
        const visibility =
          lesson.visibility === "private"
            ? "privada, visível somente ao autor e administrador"
            : "pública para compartilhamento entre professores";
        return `${lesson.title}. ${lesson.type === "live" ? "Aula ao vivo" : "Lição de casa"}, ${visibility}. Toque ou clique para consultar as ações disponíveis.`;
      },
      lessonSubmissions(lesson) {
        return this.submissions.filter((item) => item.lessonId === lesson.id);
      },
      lessonSummary(lesson) {
        const submissions = this.lessonSubmissions(lesson);
        const auto = submissions.filter((item) => item.grade && !item.grade.manual);
        const correct = auto.filter((item) => Number(item.grade.percent || 0) >= 100).length;
        const wrong = auto.filter((item) => Number(item.grade.percent || 0) < 100).length;
        const average = auto.length
          ? (
              auto.reduce((sum, item) => sum + Number(item.grade.score || 0), 0) /
              auto.length
            ).toFixed(1)
          : "0.0";
        return { submissions: submissions.length, correct, wrong, average };
      },
      userLessonSubmission(lesson, userId = this.currentUser.id) {
        return this.submissions.find(
          (item) => item.lessonId === lesson.id && item.userId === userId,
        );
      },
      activitySubmission(activity) {
        return this.submissions.find(
          (item) =>
            item.activityId === activity?.id &&
            item.lessonId === this.selectedLesson?.id &&
            item.userId === this.currentUser.id,
        );
      },
      canSubmitActivity(activity) {
        const existing = this.activitySubmission(activity);
        return !existing || existing.retryAllowed === true || this.canManage;
      },
      roleLabel(role) {
        role = this.normalizedRole(role);
        return (
          { admin: "Administrador", teacher: "Professor", student: "Aluno" }[
            role
          ] || role
        );
      },
      normalizedRole(role) {
        const value = String(role || "student").toLowerCase().trim();
        if (["admin", "administrador"].includes(value)) return "admin";
        if (["teacher", "professor", "professora"].includes(value)) return "teacher";
        return "student";
      },
      formatDate(date) {
        if (!date) return "Não definido";
        return new Intl.DateTimeFormat("pt-BR").format(
          new Date(date + "T12:00:00"),
        );
      },
      async login() {
        this.busy = true;
        this.loginError = "";
        try {
          if (controller.apiClient.isConfigured) {
            this.session = await controller.apiClient.login(this.loginForm);
          } else {
            throw new Error(
              "O Supabase ainda não foi configurado. Use a demonstração ou preencha config.js.",
            );
          }
          const authRole = this.normalizedRole(this.session.user.role);
          this.session.user = {
            ...this.session.user,
            role: authRole,
            authRole,
          };
          this.currentUser = this.session.user;
          this.profileForm = { ...this.currentUser };
          this.enterRemoteMode();
          this.view = "dashboard";
          localStorage.setItem("ebd_session", JSON.stringify(this.session));
          await this.loadRemoteRecords();
          this.startNotificationPolling();
          this.$nextTick(() => this.renderCharts());
          this.toast("Acesso realizado com sucesso.", "success");
        } catch (e) {
          this.loginError = e.message;
        } finally {
          this.busy = false;
        }
      },
      async requestPasswordReset() {
        const email = String(this.loginForm.email || "").trim().toLowerCase();
        if (!email) {
          this.loginError = "Informe seu e-mail para solicitar recuperação.";
          return;
        }
        this.busy = true;
        this.loginError = "";
        try {
          await controller.apiClient.requestPasswordReset(email);
          this.toast("Pedido enviado. Um administrador poderá redefinir sua senha.", "success");
        } catch (error) {
          this.loginError = error.message;
        } finally {
          this.busy = false;
        }
      },
      async registerStudent() {
        this.busy = true;
        this.loginError = "";
        try {
          const form = {
            ...this.registerForm,
            name: String(this.registerForm.name || "").trim(),
            email: String(this.registerForm.email || "").trim().toLowerCase(),
          };
          if (!form.name || !form.email || !form.password)
            throw new Error("Preencha nome, e-mail e senha.");
          if (form.password.length < 10)
            throw new Error("A senha precisa ter pelo menos 10 caracteres.");
          if (form.password !== form.confirmPassword)
            throw new Error("As senhas não conferem.");
          await controller.apiClient.registerStudent(form);
          this.loginForm.email = form.email;
          this.loginForm.password = "";
          this.registerForm = {
            name: "",
            email: "",
            password: "",
            confirmPassword: "",
            ageGroup: "",
            birthDate: "",
          };
          this.registerOpen = false;
          this.toast("Conta de aluno criada. Faça login para continuar.", "success");
        } catch (error) {
          this.loginError = error.message;
        } finally {
          this.busy = false;
        }
      },
      useDemo() {
        localStorage.removeItem("ebd_session");
        const demoUser = {
          id: "demo-admin",
          name: "Administrador Demo",
          email: "demo@ipv.com.br",
          role: "admin",
          room: "Todas as salas",
          roomIds: [],
          lastAccess: "Agora",
          avatar: DEFAULT_AVATAR,
          birthDate: "1999-01-01",
          ageGroup: "Jovem",
        };
        this.session = {
          token: "demo-token",
          user: demoUser,
        };
        this.currentUser = this.session.user;
        this.profileForm = { ...this.currentUser };
        if (!this.users.some((user) => user.id === demoUser.id))
          this.users.unshift(demoUser);
        this.selectedRoom = this.rooms.find((room) => room.name === "EBD Jovens");
        localStorage.setItem("ebd_session", JSON.stringify(this.session));
        this.refreshStats();
        this.$nextTick(() => this.renderCharts());
      },
      enterRemoteMode() {
        this.lessons = [];
        this.rooms = [];
        this.users = [this.currentUser].filter((user) => user?.id);
        this.students = [];
        this.liveActivities = [];
        this.attendances = [];
        this.notifications = [];
        this.selectedLesson = null;
        this.selectedRoom = null;
      },
      startNotificationPolling() {
        if (this.notificationPoller) clearInterval(this.notificationPoller);
        if (!controller.apiClient.isConfigured || !this.session?.token || this.session.token === "demo-token") return;
        this.notificationPoller = setInterval(() => {
          this.loadRemoteRecords().catch(() => {});
        }, 45000);
      },
      logout() {
        if (this.notificationPoller) clearInterval(this.notificationPoller);
        this.notificationPoller = null;
        localStorage.removeItem("ebd_session");
        this.session = null;
        this.currentUser = {};
        this.view = "dashboard";
      },
      async clearAppCache() {
        this.profileOpen = false;
        this.toast("Limpando cache e buscando a versão mais recente...", "info");
        try {
          if ("caches" in window) {
            const keys = await caches.keys();
            await Promise.all(keys.map((key) => caches.delete(key)));
          }
          if ("serviceWorker" in navigator) {
            const registrations = await navigator.serviceWorker.getRegistrations();
            await Promise.all(registrations.map((registration) => registration.unregister()));
          }
        } catch (error) {
          console.warn("Falha ao limpar cache", error);
        } finally {
          const url = new URL(window.location.href);
          url.searchParams.set("v", Date.now().toString());
          window.location.replace(url.toString());
        }
      },
      async loadRemoteRecords() {
        if (!controller.apiClient.isConfigured || !this.session?.token) return;
        const records = await controller.apiClient.listRecords(this.session.token);
        const lessons = records.data
          .filter((record) => record.kind === "lesson")
          .map((record) => ({
            id: record.externalId || record.id,
            recordId: record.id,
            ...record.payload,
          }));
        const rooms = records.data
          .filter((record) => record.kind === "room")
          .map((record) => ({
            id: record.externalId || record.id,
            recordId: record.id,
            name: record.payload.name,
            age: record.payload.age || record.payload.ageGroup || "",
            description: record.payload.description || "",
            students: record.payload.studentIds?.length || 0,
            lessons: 0,
            extra: 0,
            icon: record.payload.icon || "bi-people",
            avatars: record.payload.avatars || [],
            ...record.payload,
          }));
        const users = records.data
          .filter((record) => record.kind === "user")
          .map((record) => ({
            id: record.externalId || record.id,
            recordId: record.id,
            lastAccess: "Nunca",
            avatar: record.payload.avatar || DEFAULT_AVATAR,
            roomIds:
              record.payload.roomIds ||
              record.payload.room_ids ||
              (record.payload.room ? [record.payload.room] : []),
            ageGroup: record.payload.ageGroup || record.payload.age_group || "",
            birthDate: record.payload.birthDate || record.payload.birth_date || "",
            ...record.payload,
          }));
        this.passwordResetRequests = records.data
          .filter((record) => record.kind === "password_reset_request")
          .map((record) => ({
            id: record.externalId || record.id,
            recordId: record.id,
            ...record.payload,
          }));
        this.submissions = records.data
          .filter((record) => record.kind === "submission")
          .map((record) => ({
            id: record.externalId || record.id,
            recordId: record.id,
            ...record.payload,
          }));
        this.assessments = records.data
          .filter((record) => record.kind === "assessment")
          .map((record) => ({
            id: record.externalId || record.id,
            recordId: record.id,
            ...record.payload,
          }));
        this.attendances = records.data
          .filter((record) => record.kind === "attendance")
          .map((record) => ({
            id: record.externalId || record.id,
            recordId: record.id,
            ...record.payload,
          }));
        const remoteNotifications = records.data
          .filter((record) => record.kind === "notification")
          .map((record) => ({
            id: record.externalId || record.id,
            recordId: record.id,
            read: false,
            time: "Agora",
            icon: "bi-info-circle",
            ...record.payload,
          }));
        this.lessons = lessons;
        this.rooms = rooms;
        this.users = users.length
          ? users
          : [this.currentUser].filter((user) => user?.id);
        const remoteCurrent = this.users.find(
          (user) => user.id === this.currentUser.id || user.email === this.currentUser.email,
        );
        if (remoteCurrent) {
          const authRole = this.currentRole;
          this.currentUser = {
            ...remoteCurrent,
            ...this.currentUser,
            role: authRole,
            authRole,
          };
          this.session.user = this.currentUser;
          this.profileForm = { ...this.currentUser };
          this.users = this.users.map((user) =>
            user.id === this.currentUser.id || user.email === this.currentUser.email
              ? { ...user, role: authRole, authRole }
              : user,
          );
          localStorage.setItem("ebd_session", JSON.stringify(this.session));
        }
        if (this.isAdmin) {
          const resetNotifications = this.passwordResetRequests
            .filter((request) => request.status !== "resolved")
            .map((request) => ({
              id: `reset-${request.id}`,
              title: "Recuperação de senha",
              message: `${request.name || request.email} solicitou redefinição de acesso.`,
              time: "Agora",
              icon: "bi-key",
              read: false,
              type: "password_reset_request",
              email: request.email,
              requestId: request.id,
            }));
          this.notifications = [...resetNotifications, ...this.notifications];
        }
        const applicableNotifications = remoteNotifications.filter((note) =>
          this.notificationAppliesToUser(note),
        );
        const knownNotificationIds = new Set(this.notifications.map((note) => note.id));
        applicableNotifications
          .filter((note) => !knownNotificationIds.has(note.id))
          .forEach((note) => this.notifyDevice(note.title, note.message, note.icon));
        this.notifications = [
          ...applicableNotifications,
          ...this.notifications.filter(
            (note) => !remoteNotifications.some((remote) => remote.id === note.id),
          ),
        ];
        this.students = this.users
          .filter((user) => user.role === "student")
          .map((user) => ({
            ...user,
            present: false,
            grade: user.grade || "0,0",
            attendance: user.attendance || 0,
            missions: user.missions || 0,
            avatar: user.avatar || DEFAULT_AVATAR,
          }));
        this.selectedRoom =
          this.rooms.find((room) => room.name === this.currentUser.room) ||
          this.rooms[0] ||
          null;
        this.refreshStats();
      },
      navigate(id) {
        const item = this.nav.find((entry) => entry.id === id);
        if (item?.roles && !item.roles.includes(this.currentRole)) {
          this.toast("Seu perfil não tem acesso a esta área.", "error");
          this.view = "dashboard";
          return;
        }
        this.view = id;
        this.sidebarOpen = false;
        this.notificationOpen = false;
        this.$nextTick(() => this.renderCharts());
      },
      renderCharts() {
        const submissions =
          this.isStudent
            ? this.submissions.filter((item) => item.userId === this.currentUser.id)
            : this.submissions;
        const recent = submissions.slice(0, 8).reverse();
        const activityKinds = [
          ...new Set(
            this.lessons.flatMap((lesson) =>
              (lesson.activities || []).map((activity) => activity.kind),
            ),
          ),
        ].slice(0, 8);
        const roomLabels = this.visibleRooms.map((room) => room.name);
        const common = {
          responsive: true,
          maintainAspectRatio: true,
          plugins: { legend: { display: false } },
          scales: {
            y: {
              beginAtZero: true,
              grid: { color: "rgba(120,120,140,.12)" },
              ticks: { color: "#8a8da0" },
            },
            x: { grid: { display: false }, ticks: { color: "#8a8da0" } },
          },
        };
        const el = document.getElementById("progressChart");
        if (el) {
          this.charts.progress?.destroy();
          this.charts.progress = new Chart(el, {
            type: "line",
            data: {
              labels: recent.length
                ? recent.map((item) => this.formatDate(String(item.submittedAt || "").slice(0, 10)))
                : ["Sem respostas"],
              datasets: [
                {
                  data: recent.length
                    ? recent.map((item) => Number(item.grade?.score || 0))
                    : [0],
                  borderColor: "#5b3cc4",
                  backgroundColor: "rgba(91,60,196,.12)",
                  fill: true,
                  tension: 0.38,
                  pointRadius: 3,
                },
              ],
            },
            options: common,
          });
        }
        const a = document.getElementById("activityChart");
        if (a) {
          this.charts.activity?.destroy();
          this.charts.activity = new Chart(a, {
            type: "bar",
            data: {
              labels: activityKinds.length ? activityKinds : ["Sem atividades"],
              datasets: [
                {
                  data: activityKinds.length
                    ? activityKinds.map((kind) => {
                        const items = submissions.filter(
                          (item) => item.activityKind === kind && item.grade,
                        );
                        return items.length
                          ? Number(
                              (
                                items.reduce(
                                  (sum, item) => sum + Number(item.grade.score || 0),
                                  0,
                                ) / items.length
                              ).toFixed(1),
                            )
                          : 0;
                      })
                    : [0],
                  backgroundColor: [
                    "#5b3cc4",
                    "#20a66a",
                    "#2e86de",
                    "#e79c28",
                    "#9b59b6",
                  ],
                  borderRadius: 8,
                },
              ],
            },
            options: common,
          });
        }
        const r = document.getElementById("roomChart");
        if (r) {
          this.charts.room?.destroy();
          this.charts.room = new Chart(r, {
            type: "doughnut",
            data: {
              labels: roomLabels.length ? roomLabels : ["Sem salas"],
              datasets: [
                {
                  data: roomLabels.length
                    ? roomLabels.map(
                        (roomName) =>
                          submissions.filter((item) => item.room === roomName).length,
                      )
                    : [1],
                  backgroundColor: [
                    "#5b3cc4",
                    "#20a66a",
                    "#2e86de",
                    "#e79c28",
                    "#9b59b6",
                  ],
                  borderWidth: 0,
                },
              ],
            },
            options: {
              responsive: true,
              plugins: {
                legend: {
                  position: "bottom",
                  labels: { color: "#8a8da0", usePointStyle: true },
                },
              },
            },
          });
        }
      },
      openLesson(lesson) {
        this.selectedLesson = lesson;
        if (lesson.type === "live") {
          this.view = "live";
          this.scheduleLiveEndWarnings(lesson);
          if (this.settings.narration)
            this.speak(`${lesson.title}. Aula ao vivo em ${lesson.room}.`);
          return;
        }
        const first = lesson.activities?.[0];
        if (first) this.openActivityPlayer(first);
        else this.toast(`Aula “${lesson.title}” aberta.`, "info");
        if (this.settings.narration)
          this.speak(`${lesson.title}. ${lesson.description}`);
      },
      async openRoom(room) {
        this.selectedRoom = room;
        this.view = "roomDetail";
        if (this.isStudent) await this.registerRoomJoin(room);
      },
      async saveAttendanceRecord(record) {
        const index = this.attendances.findIndex((item) => item.id === record.id);
        if (index >= 0) this.attendances.splice(index, 1, { ...this.attendances[index], ...record });
        else this.attendances.unshift(record);
        if (controller.apiClient.isConfigured && this.session?.token)
          await controller.apiClient.upsertRecord(this.session.token, "attendance", record);
      },
      async registerRoomJoin(room) {
        if (!room || !this.currentUser?.id) return;
        const record = {
          id: `room-join-${room.id || room.name}-${this.currentUser.id}`,
          type: "room_join",
          room: room.name,
          roomId: room.id,
          userId: this.currentUser.id,
          userName: this.currentUser.name,
          ownerId: this.currentUser.id,
          visibility: "public",
          joinedAt: new Date().toISOString(),
          status: "active",
        };
        await this.saveAttendanceRecord(record).catch((error) =>
          this.toast(`Falha ao registrar entrada: ${error.message}`, "error"),
        );
        await this.publishNotification({
          id: `teacher-room-join-${room.id || room.name}-${this.currentUser.id}-${Date.now()}`,
          title: "Aluno entrou na sala",
          message: `${this.currentUser.name} entrou em ${room.name}.`,
          icon: "bi-door-open",
          room: room.name,
          roomId: room.id,
          role: "teacher",
          type: "room_join",
        });
      },
      openRoomEditor(room = null) {
        if (!this.canManage) {
          this.toast("Somente professores e administradores podem editar salas.", "error");
          return;
        }
        this.roomForm = {
          id: room?.id || "",
          name: room?.name || "",
          ageGroup: room?.ageGroup || room?.age || "",
          description: room?.description || "",
          image: room?.image || "",
          imageMode: room?.image?.startsWith("data:") ? "upload" : "url",
          icon: room?.icon || "bi-people",
          status: room?.status || "active",
          teacherIds: room?.teacherIds || [],
          studentIds: room?.studentIds || [],
          avatars: room?.avatars || [],
        };
        this.roomEditor = true;
      },
      async saveRoom() {
        if (!this.canManage) {
          this.toast("Somente professores e administradores podem salvar salas.", "error");
          return;
        }
        const room = new Room(this.roomForm);
        if (!room.name) {
          this.toast("Informe o nome da sala.", "error");
          return;
        }
        try {
          const payload = {
            ...room,
            age: room.ageGroup,
            image:
              this.roomForm.image ||
              "https://images.unsplash.com/photo-1524995997946-a1c2e315a42f?auto=format&fit=crop&w=900&q=75",
            icon: this.roomForm.icon || "bi-people",
            students: room.studentIds.length,
            lessons: 0,
            extra: 0,
            avatars: this.roomForm.avatars || [],
            ownerId: this.currentUser.id,
            visibility: "public",
          };
          if (controller.apiClient.isConfigured && this.session?.token)
            await controller.apiClient.upsertRecord(this.session.token, "room", payload);
          const index = this.rooms.findIndex((item) => item.id === payload.id);
          if (index >= 0) this.rooms.splice(index, 1, payload);
          else this.rooms.unshift(payload);
          this.selectedRoom = payload;
          this.roomEditor = false;
          this.refreshStats();
          this.toast("Sala salva com sucesso.", "success");
        } catch (error) {
          this.toast(`Falha ao salvar sala: ${error.message}`, "error");
        }
      },
      async deleteRoom(room) {
        if (!this.canManage) {
          this.toast("Somente professores e administradores podem excluir salas.", "error");
          return;
        }
        if (!window.confirm(`Excluir a sala "${room.name}"?`)) return;
        if (this.lessons.some((lesson) => lesson.room === room.name || lesson.roomId === room.id)) {
          this.toast("Exclua ou mova as aulas desta sala antes.", "error");
          return;
        }
        if (controller.apiClient.isConfigured && this.session?.token)
          await controller.apiClient.deleteRecord(this.session.token, room.id);
        this.rooms = this.rooms.filter((item) => item.id !== room.id);
        if (this.selectedRoom?.id === room.id) this.selectedRoom = this.rooms[0] || null;
        this.refreshStats();
        this.toast("Sala excluída.", "success");
      },
      createLessonForRoom(room = this.activeRoom) {
        if (!this.canManage) {
          this.toast("Somente professores e administradores podem criar aulas.", "error");
          return;
        }
        if (!room) {
          this.toast("Crie uma sala antes de cadastrar aulas.", "error");
          this.openRoomEditor();
          return;
        }
        this.selectedRoom = room || null;
        this.openLessonEditor(room || null);
      },
      openActivityPlayer(activity) {
        this.selectedActivity = Activity.normalize(activity);
        const existing = this.activitySubmission(this.selectedActivity);
        this.activityAnswer = existing?.answer || {};
        this.activityFeedback = [];
        this.activitySubmitted = Boolean(existing);
        if (this.selectedActivity.kind === "Caça-palavras") {
          const puzzle = Activity.buildWordSearch(this.selectedActivity);
          this.wordSearch = {
            ...puzzle,
            selected: [],
            found: [],
          };
        } else {
          this.wordSearch = { grid: [], placements: [], selected: [], found: [] };
        }
        this.activityPlayerOpen = true;
      },
      toggleQuizOption(questionIndex, optionIndex) {
        const current = new Set(this.activityAnswer.questions?.[questionIndex] || []);
        if (current.has(optionIndex)) current.delete(optionIndex);
        else current.add(optionIndex);
        this.activityAnswer = {
          ...this.activityAnswer,
          questions: {
            ...(this.activityAnswer.questions || {}),
            [questionIndex]: [...current],
          },
        };
      },
      setTrueFalseAnswer(index, value) {
        this.activityAnswer = {
          ...this.activityAnswer,
          statements: {
            ...(this.activityAnswer.statements || {}),
            [index]: value,
          },
        };
      },
      setBlankAnswer(index, value) {
        this.activityAnswer = {
          ...this.activityAnswer,
          blanks: { ...(this.activityAnswer.blanks || {}), [index]: value },
        };
      },
      wordSearchCellKey(row, col) {
        return `${row}:${col}`;
      },
      isWordSearchSelected(row, col) {
        return this.wordSearch.selected.some(
          (cell) => cell.row === row && cell.col === col,
        );
      },
      isWordSearchFound(row, col) {
        return this.wordSearch.found.some((found) =>
          found.cells.some((cell) => cell.row === row && cell.col === col),
        );
      },
      toggleWordSearchCell(row, col) {
        const key = this.wordSearchCellKey(row, col);
        const selected = this.wordSearch.selected.filter(
          (cell) => this.wordSearchCellKey(cell.row, cell.col) !== key,
        );
        if (selected.length === this.wordSearch.selected.length)
          selected.push({ row, col });
        this.wordSearch.selected = selected;
        this.checkWordSearchSelection();
      },
      checkWordSearchSelection() {
        const selectedKeys = new Set(
          this.wordSearch.selected.map((cell) =>
            this.wordSearchCellKey(cell.row, cell.col),
          ),
        );
        const found = this.wordSearch.placements.find((placement) => {
          if (placement.cells.length !== selectedKeys.size) return false;
          return placement.cells.every((cell) =>
            selectedKeys.has(this.wordSearchCellKey(cell.row, cell.col)),
          );
        });
        if (!found) return;
        if (!this.wordSearch.found.some((item) => item.word === found.word)) {
          this.wordSearch.found.push(found);
          this.activityAnswer = {
            ...this.activityAnswer,
            words: this.wordSearch.found.map((item) => item.word),
          };
          this.toast(`Palavra encontrada: ${found.word}`, "success");
        }
        this.wordSearch.selected = [];
      },
      currentActivityGrade() {
        if (!this.selectedActivity) return null;
        return Activity.grade(this.selectedActivity, this.activityAnswer);
      },
      currentActivityFeedback() {
        if (!this.selectedActivity) return [];
        return Activity.feedback(this.selectedActivity, this.activityAnswer);
      },
      finishActivity() {
        if (!window.confirm("Tem certeza que deseja concluir esta atividade?"))
          return;
        if (!this.canSubmitActivity(this.selectedActivity)) {
          this.activityFeedback = [
            "Esta atividade já foi concluída. Uma nova tentativa precisa ser liberada pelo professor.",
          ];
          this.toast("Nova tentativa bloqueada.", "error");
          return;
        }
        if (
          this.selectedActivity?.kind === "Caça-palavras" &&
          this.wordSearch.selected.length
        ) {
          this.activityFeedback = [
            "Há letras selecionadas que não formam uma palavra cadastrada. Limpe a seleção ou encontre a palavra correta.",
          ];
          this.toast("A seleção do caça-palavras ainda não está correta.", "error");
          return;
        }
        const grade = this.currentActivityGrade();
        const feedback = grade?.manual ? [] : this.currentActivityFeedback();
        const submission = {
          id: `${this.selectedLesson?.id || "lesson"}-${this.selectedActivity?.id || "activity"}-${this.currentUser.id}`,
          lessonId: this.selectedLesson?.id,
          activityId: this.selectedActivity?.id,
          activityKind: this.selectedActivity?.kind,
          userId: this.currentUser.id,
          ownerId: this.currentUser.id,
          room: this.selectedLesson?.room || this.currentUser.room,
          answer: this.activityAnswer,
          grade,
          feedback,
          status: grade?.manual
            ? "pending_review"
            : grade?.percent >= 100
              ? "correct"
              : "incorrect",
          retryAllowed: false,
          submittedAt: new Date().toISOString(),
        };
        if (controller.apiClient.isConfigured && this.session?.token)
          controller.apiClient
            .upsertRecord(this.session.token, "submission", submission)
            .catch((error) => this.toast(error.message, "error"));
        const index = this.submissions.findIndex((item) => item.id === submission.id);
        if (index >= 0) this.submissions.splice(index, 1, submission);
        else this.submissions.unshift(submission);
        this.publishNotification({
          title: "Atividade respondida",
          message: `${this.currentUser.name} concluiu ${this.selectedActivity?.title || this.selectedActivity?.kind}.`,
          icon: "bi-check2-circle",
          room: submission.room,
          lessonId: submission.lessonId,
          role: "teacher",
          type: "activity_submission",
        }).catch(() => {});
        this.activitySubmitted = true;
        this.activityFeedback = feedback;
        this.refreshStats();
        this.$nextTick(() => this.renderCharts());
        if (grade?.manual)
          this.toast("Resposta salva para avaliacao do professor.", "success");
        else if (grade.percent >= 100)
          this.toast("Atividade concluída corretamente.", "success");
        else
          this.toast("Atividade concluída, mas há respostas incorretas.", "error");
        if (!grade || grade.manual || grade.percent >= 100) this.showSuccess();
      },
      openLessonEditor(room = this.activeRoom) {
        if (room?.title) {
          const lesson = room;
          this.lessonForm = {
            ...lesson,
            imageMode: lesson.image?.startsWith("data:") ? "upload" : "url",
            activities: (lesson.activities || []).map((activity) =>
              Activity.normalize(activity),
            ),
          };
          this.lessonStep = 1;
          this.lessonEditor = true;
          return;
        }
        this.lessonForm = {
          id: "",
          title: "",
          type: "home",
          room: room?.name || this.currentUser.room || this.rooms[0]?.name || "",
          roomId: room?.id || "",
          openDate: new Date().toISOString().slice(0, 10),
          dueDate: this.nextSaturday(),
          description: "",
          image: "",
          imageMode: "url",
          videoUrl: "",
          videoStart: "00:00",
          videoEnd: "",
          activities: [],
          published: true,
          visibility: "public",
          creatorId: this.currentUser.id,
          creatorName: this.currentUser.name,
        };
        this.lessonStep = 1;
        this.lessonEditor = true;
      },
      nextSaturday() {
        const d = new Date();
        d.setDate(d.getDate() + ((6 - d.getDay() + 7) % 7 || 7));
        return d.toISOString().slice(0, 10);
      },
      activityTypeMeta(kind) {
        return (
          this.activityTypes.find((type) => type.kind === kind) || {
            kind,
            icon: "bi-ui-checks",
            description: "Atividade customizada.",
          }
        );
      },
      addActivity() {
        if (!this.newActivityKind) return;
        this.lessonForm.activities.push(Activity.create(this.newActivityKind));
        this.newActivityKind = "";
      },
      normalizeActivity(activity) {
        return Activity.normalize(activity);
      },
      addQuizQuestion(activity) {
        activity.questions.push({
          prompt: "",
          explanation: "",
          options: [
            { text: "", correct: true },
            { text: "", correct: false },
          ],
        });
      },
      addQuizOption(question) {
        question.options.push({ text: "", correct: false });
      },
      addTrueFalseStatement(activity) {
        activity.statements.push({ prompt: "", answer: true, explanation: "" });
      },
      addBlank(activity) {
        activity.blanks.push({
          prompt: "",
          answers: [""],
          caseSensitive: false,
        });
      },
      addAcceptedAnswer(list) {
        list.push("");
      },
      addWord(activity) {
        activity.words.push("");
      },
      addOrderItem(activity) {
        activity.items.push({ text: "", order: activity.items.length + 1 });
      },
      addPair(activity) {
        activity.pairs.push({ left: "", right: "" });
      },
      activityErrors(activity) {
        return Activity.validate(activity);
      },
      validateLessonForm() {
        const lesson = new Lesson(this.lessonForm);
        return lesson.validate();
      },
      async saveLesson() {
        this.lessonForm.activities = this.lessonForm.activities.map((activity) =>
          Activity.normalize(activity),
        );
        const errors = this.validateLessonForm();
        if (errors.length) {
          this.toast(errors[0], "error");
          return;
        }
        const lesson = {
          ...this.lessonForm,
          id: this.lessonForm.id || crypto.randomUUID(),
          duration: 20,
          progress: 0,
          color: "#5b3cc4",
          ownerId: this.currentUser.id,
          roomId:
            this.lessonForm.roomId ||
            this.rooms.find((room) => room.name === this.lessonForm.room)?.id ||
            "",
          creatorId: this.lessonForm.creatorId || this.currentUser.id,
          creatorName: this.lessonForm.creatorName || this.currentUser.name,
          image:
            this.lessonForm.image ||
            "https://images.unsplash.com/photo-1490730141103-6cac27aaab94?auto=format&fit=crop&w=900&q=75",
        };
        if (controller.apiClient.isConfigured)
          await controller.apiClient.upsertRecord(
            this.session.token,
            "lesson",
            lesson,
          );
        const index = this.lessons.findIndex((item) => item.id === lesson.id);
        if (index >= 0) this.lessons.splice(index, 1, lesson);
        else this.lessons.unshift(lesson);
        this.lessonEditor = false;
        this.refreshStats();
        this.toast("Aula salva e publicada.", "success");
        this.addNotification(
          "Nova aula publicada",
          lesson.title,
          "bi-journal-plus",
        );
        if (lesson.type === "live" || lesson.published) {
          await this.publishStudentNotification({
            title: lesson.type === "live" ? "Sala ao vivo" : "Nova aula publicada",
            message:
              lesson.type === "live"
                ? `${lesson.room} está ao vivo: ${lesson.title}`
                : `${lesson.title} foi publicada em ${lesson.room}.`,
            icon: lesson.type === "live" ? "bi-broadcast" : "bi-journal-plus",
            room: lesson.room,
            roomId: lesson.roomId,
            lessonId: lesson.id,
            role: "student",
            type: lesson.type === "live" ? "live_lesson" : "lesson_published",
          });
        }
      },
      async deleteLesson(lesson) {
        if (!window.confirm(`Excluir a aula "${lesson.title}"?`)) return;
        if (controller.apiClient.isConfigured && this.session?.token)
          await controller.apiClient.deleteRecord(this.session.token, lesson.id);
        this.lessons = this.lessons.filter((item) => item.id !== lesson.id);
        this.submissions = this.submissions.filter((item) => item.lessonId !== lesson.id);
        this.assessments = this.assessments.filter((item) => item.lessonId !== lesson.id);
        this.refreshStats();
        this.toast("Aula excluída.", "success");
      },
      openLessonResults(lesson) {
        this.selectedLesson = lesson;
        this.lessonStudentResults = this.students
          .filter((student) => !lesson.room || this.roomMatchesUser({ name: lesson.room, id: lesson.roomId }, student))
          .map((student) => {
            const submissions = this.submissions.filter(
              (item) => item.lessonId === lesson.id && item.userId === student.id,
            );
            const graded = submissions.filter((item) => item.grade && !item.grade.manual);
            const average = graded.length
              ? graded.reduce((sum, item) => sum + Number(item.grade.score || 0), 0) /
                graded.length
              : "";
            const assessment = this.assessments.find(
              (item) => item.lessonId === lesson.id && item.userId === student.id,
            );
            return {
              ...student,
              submissions,
              present: this.studentPresenceOk(student) || submissions.length > 0 || student.present,
              presenceLabel: this.studentPresenceLabel(student),
              gradeValue: assessment?.grade ?? average,
              feedback: assessment?.feedback || "",
              evidence: submissions.length
                ? `${submissions.length} resposta(s): ${submissions
                    .map((item) => item.status)
                    .join(", ")}`
                : "",
            };
          });
        this.lessonResultsOpen = true;
      },
      viewStudentEvidence(student) {
        this.toast(
          student.evidence || "O aluno ainda não enviou evidência.",
          "info",
        );
      },
      async saveStudentAssessment(student) {
        const assessment = {
          id: `assessment-${this.selectedLesson?.id}-${student.id}`,
          lessonId: this.selectedLesson?.id,
          userId: student.id,
          grade: Number(student.gradeValue),
          feedback: student.feedback,
          teacherId: this.currentUser.id,
          ownerId: this.currentUser.id,
          room: this.selectedLesson?.room,
        };
        if (controller.apiClient.isConfigured)
          await controller.apiClient.upsertRecord(
            this.session.token,
            "assessment",
            assessment,
          );
        const index = this.assessments.findIndex((item) => item.id === assessment.id);
        if (index >= 0) this.assessments.splice(index, 1, assessment);
        else this.assessments.unshift(assessment);
        this.toast(`Avaliação de ${student.name} salva.`, "success");
      },
      async allowRetry(student) {
        this.submissions
          .filter(
            (item) =>
              item.lessonId === this.selectedLesson?.id && item.userId === student.id,
          )
          .forEach((item) => (item.retryAllowed = true));
        if (controller.apiClient.isConfigured && this.session?.token)
          for (const item of this.submissions.filter(
            (submission) =>
              submission.lessonId === this.selectedLesson?.id &&
              submission.userId === student.id,
          ))
            await controller.apiClient.upsertRecord(
              this.session.token,
              "submission",
              item,
            );
        this.toast(`Retentativa liberada para ${student.name}.`, "success");
      },
      exportLessonResults() {
        const rows = [
          ["Aluno", "Presença", "Entrega", "Nota", "Feedback"],
          ...this.lessonStudentResults.map((s) => [
            s.name,
            s.present ? "Presente" : "Ausente",
            s.evidence || "",
            s.gradeValue,
            s.feedback || "",
          ]),
        ];
        const csv = rows
          .map((r) =>
            r.map((v) => `"${String(v ?? "").replace(/"/g, '""')}"`).join(","),
          )
          .join("\n");
        const blob = new Blob([csv], { type: "text/csv;charset=utf-8" }),
          a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = `resultados-${(this.selectedLesson?.title || "aula").toLowerCase().replace(/[^a-z0-9]+/g, "-")}.csv`;
        a.click();
        URL.revokeObjectURL(a.href);
      },
      openUserEditor(user = null) {
        this.userForm = {
          id: user?.id || "",
          name: user?.name || "",
          email: user?.email || "",
          role: user?.role || "student",
          room: user?.room || this.rooms[0]?.name || "",
          roomIds: this.userRoomIds(user || { room: this.rooms[0]?.name || "" }),
          ageGroup: user?.ageGroup || user?.age_group || "",
          birthDate: user?.birthDate || user?.birth_date || "",
          firstAccess: user?.firstAccess !== false,
          password: "",
        };
        this.userEditor = true;
      },
      async saveUser() {
        try {
          const roomIds = Array.isArray(this.userForm.roomIds)
            ? this.userForm.roomIds
            : this.userForm.room
              ? [this.userForm.room]
              : [];
          const user = {
            id: this.userForm.id || crypto.randomUUID(),
            ...this.userForm,
            roomIds,
            room: roomIds[0] || this.userForm.room || "",
            lastAccess: "Nunca",
            avatar: this.userForm.avatar || DEFAULT_AVATAR,
          };
          let created = { user };
          if (controller.apiClient.isConfigured)
            created = await controller.apiClient.createUser(this.session.token, user);
          const saved = created.user || user;
          const index = this.users.findIndex((item) => item.id === saved.id);
          if (index >= 0) this.users.splice(index, 1, saved);
          else this.users.push(saved);
          this.userEditor = false;
          this.toast("Usuário salvo com sucesso.", "success");
        } catch (error) {
          this.toast(`Falha ao salvar usuário: ${error.message}`, "error");
        }
      },
      async deleteUser(user) {
        if (user.id === this.currentUser.id) {
          this.toast("Você não pode excluir seu próprio usuário logado.", "error");
          return;
        }
        if (!window.confirm(`Excluir o usuário "${user.name}"?`)) return;
        try {
          if (controller.apiClient.isConfigured && this.session?.token)
            await controller.apiClient.deleteUser(this.session.token, user.id);
          this.users = this.users.filter((item) => item.id !== user.id);
          this.students = this.students.filter((item) => item.id !== user.id);
          this.toast("Usuário removido.", "success");
        } catch (error) {
          this.toast(`Falha ao excluir usuário: ${error.message}`, "error");
        }
      },
      async resetUserAccess(user) {
        const password = window.prompt(`Nova senha temporária para ${user.name}:`);
        if (!password) return;
        try {
          if (controller.apiClient.isConfigured && this.session?.token)
            await controller.apiClient.updateUserAccess(this.session.token, {
              userId: user.id,
              password,
              firstAccess: true,
            });
          user.firstAccess = true;
          user.accessResetAt = new Date().toISOString();
          if (controller.apiClient.isConfigured && this.session?.token)
            await controller.apiClient.upsertRecord(this.session.token, "user", user);
          const request = this.passwordResetRequests.find(
            (item) => item.email === user.email && item.status !== "resolved",
          );
          if (request && controller.apiClient.isConfigured && this.session?.token) {
            const resolved = {
              ...request,
              status: "resolved",
              resolvedAt: new Date().toISOString(),
              resolvedBy: this.currentUser.id,
            };
            await controller.apiClient.upsertRecord(
              this.session.token,
              "password_reset_request",
              resolved,
            );
            this.passwordResetRequests = this.passwordResetRequests.map((item) =>
              item.id === request.id ? resolved : item,
            );
            this.notifications = this.notifications.filter(
              (note) => note.requestId !== request.id,
            );
          }
          this.toast("Acesso redefinido. Informe a senha temporária ao usuário.", "success");
        } catch (error) {
          this.toast(`Falha ao redefinir acesso: ${error.message}`, "error");
        }
      },
      async saveProfile() {
        const authRole = this.currentRole;
        if (this.passwordForm.newPassword || this.passwordForm.confirmPassword) {
          if (this.passwordForm.newPassword !== this.passwordForm.confirmPassword) {
            this.toast("A confirmação da nova senha não confere.", "error");
            return;
          }
          if (this.passwordForm.newPassword.length < 10) {
            this.toast("A nova senha precisa ter no mínimo 10 caracteres.", "error");
            return;
          }
          try {
            await controller.apiClient.changeOwnPassword(this.session.token, this.passwordForm);
            this.passwordForm = {
              currentPassword: "",
              newPassword: "",
              confirmPassword: "",
            };
            this.toast("Senha alterada com sucesso.", "success");
          } catch (error) {
            this.toast(`Falha ao alterar senha: ${error.message}`, "error");
            return;
          }
        }
        this.profileForm.firstAccess = false;
        Object.assign(this.currentUser, this.profileForm);
        this.currentUser.role = authRole;
        this.currentUser.authRole = authRole;
        this.session.user = this.currentUser;
        localStorage.setItem("ebd_session", JSON.stringify(this.session));
        if (controller.apiClient.isConfigured && this.session?.token)
          await controller.apiClient.upsertRecord(
            this.session.token,
            "user",
            this.currentUser,
          );
        this.toast("Perfil atualizado.", "success");
      },
      refreshStats() {
        const visibleLessons = this.lessons.filter((lesson) =>
          this.canViewLesson(lesson),
        );
        const userSubmissions =
          this.isStudent
            ? this.submissions.filter((item) => item.userId === this.currentUser.id)
            : this.submissions.filter((item) =>
                visibleLessons.some((lesson) => lesson.id === item.lessonId),
              );
        const graded = userSubmissions.filter((item) => item.grade && !item.grade.manual);
        const studentCount =
          this.isStudent ? 1 : this.students.length;
        const completed =
          this.isStudent
            ? new Set(userSubmissions.map((item) => item.lessonId)).size
            : visibleLessons.length;
        const average = graded.length
          ? (
              graded.reduce((sum, item) => sum + Number(item.grade.score || 0), 0) /
              graded.length
            ).toFixed(1)
          : "0.0";
        this.stats = {
          ...this.stats,
          completed,
          average,
          attendance:
            this.isStudent
              ? visibleLessons.length
                ? Math.round((completed / visibleLessons.length) * 100)
                : 0
              : studentCount
                ? Math.round(
                    (new Set(userSubmissions.map((item) => item.userId)).size /
                      studentCount) *
                      100,
                  )
                : 0,
          present:
            this.isStudent
              ? userSubmissions.length
              : new Set(userSubmissions.map((item) => item.userId)).size,
          pending: Math.max(visibleLessons.length - completed, 0),
          streak: this.calculateStreak(userSubmissions),
        };
      },
      calculateStreak(submissions) {
        if (!submissions.length) return 0;
        const days = new Set(
          submissions.map((item) => String(item.submittedAt || "").slice(0, 10)),
        );
        return Math.min(days.size, 52);
      },
      loadAvatar(e) {
        const f = e.target.files?.[0];
        if (!f || f.size > 2e6) {
          this.toast("Escolha uma imagem de até 2 MB.", "error");
          return;
        }
        const reader = new FileReader();
        reader.onload = () => (this.profileForm.avatar = reader.result);
        reader.readAsDataURL(f);
      },
      loadRoomImage(e) {
        const file = e.target.files?.[0];
        if (!file) return;
        if (!file.type.startsWith("image/") || file.size > 2e6) {
          this.toast("Escolha uma imagem de até 2 MB.", "error");
          e.target.value = "";
          return;
        }
        const reader = new FileReader();
        reader.onload = () => (this.roomForm.image = reader.result);
        reader.readAsDataURL(file);
      },
      loadLessonImage(e) {
        const file = e.target.files?.[0];
        if (!file) return;
        if (!file.type.startsWith("image/") || file.size > 2e6) {
          this.toast("Escolha uma imagem de até 2 MB.", "error");
          e.target.value = "";
          return;
        }
        const reader = new FileReader();
        reader.onload = () => (this.lessonForm.image = reader.result);
        reader.readAsDataURL(file);
      },
      async toggleAttendance() {
        const lesson = this.currentLiveLesson;
        if (!lesson) {
          this.toast("Selecione uma aula ao vivo para abrir a chamada.", "error");
          return;
        }
        const open = !this.isAttendanceOpen;
        this.attendanceOpen = open;
        lesson.attendanceOpen = open;
        const record = {
          id: `call-${lesson.id}`,
          type: "call_open",
          lessonId: lesson.id,
          lessonTitle: lesson.title,
          room: lesson.room,
          roomId: lesson.roomId,
          ownerId: this.currentUser.id,
          teacherId: this.currentUser.id,
          visibility: "public",
          open,
          openedAt: open ? new Date().toISOString() : this.currentAttendanceState?.openedAt,
          closedAt: open ? null : new Date().toISOString(),
          status: open ? "open" : "closed",
        };
        await this.saveAttendanceRecord(record).catch((error) =>
          this.toast(`Falha ao salvar chamada: ${error.message}`, "error"),
        );
        await this.publishNotification({
          title: open ? "Chamada aberta" : "Chamada encerrada",
          message: open
            ? `${lesson.title}: confirme sua presença.`
            : `${lesson.title}: chamada encerrada.`,
          icon: "bi-person-check",
          room: lesson.room,
          roomId: lesson.roomId,
          lessonId: lesson.id,
          role: "student",
          type: open ? "attendance_open" : "attendance_closed",
        });
        this.scheduleLiveEndWarnings(lesson);
      },
      async confirmPresence() {
        const lesson = this.currentLiveLesson;
        if (!lesson || !this.isAttendanceOpen) {
          this.toast("A chamada ainda não está aberta.", "error");
          return;
        }
        const student =
          this.students.find((item) => item.id === this.currentUser.id) ||
          { ...this.currentUser, id: this.currentUser.id };
        if (student) student.present = true;
        const record = {
          id: `presence-${lesson.id}-${this.currentUser.id}`,
          type: "presence",
          lessonId: lesson.id,
          lessonTitle: lesson.title,
          room: lesson.room,
          roomId: lesson.roomId,
          userId: this.currentUser.id,
          userName: this.currentUser.name,
          ownerId: this.currentUser.id,
          visibility: "public",
          studentConfirmedAt: new Date().toISOString(),
          status: "student_confirmed",
        };
        await this.saveAttendanceRecord(record).catch((error) =>
          this.toast(`Falha ao registrar presença: ${error.message}`, "error"),
        );
        await this.publishNotification({
          title: "Aluno marcou presença",
          message: `${this.currentUser.name} confirmou presença em ${lesson.title}.`,
          icon: "bi-person-check-fill",
          room: lesson.room,
          roomId: lesson.roomId,
          lessonId: lesson.id,
          role: "teacher",
          type: "student_presence",
        });
        this.toast("Presença registrada.", "success");
        this.showSuccess();
      },
      async validatePresence(student) {
        const lesson = this.currentLiveLesson || this.selectedLesson;
        if (!lesson || !student) return;
        const current = this.studentPresenceState(student.id, lesson) || {};
        const record = {
          id: `presence-${lesson.id}-${student.id}`,
          type: "presence",
          lessonId: lesson.id,
          lessonTitle: lesson.title,
          room: lesson.room,
          roomId: lesson.roomId,
          userId: student.id,
          userName: student.name,
          ownerId: student.id,
          visibility: "public",
          ...current,
          teacherId: this.currentUser.id,
          teacherValidatedAt: new Date().toISOString(),
          status: "teacher_validated",
        };
        await this.saveAttendanceRecord(record).catch((error) =>
          this.toast(`Falha ao validar presença: ${error.message}`, "error"),
        );
        student.present = true;
        this.toast(`Presença de ${student.name} validada.`, "success");
      },
      scheduleLiveEndWarnings(lesson) {
        if (!lesson || !this.canManage) return;
        const duration = Number(lesson.duration || 60);
        if (!duration || duration <= 10) return;
        window.clearTimeout(this.liveWarn10);
        window.clearTimeout(this.liveWarn5);
        this.liveWarn10 = window.setTimeout(
          () => this.addNotification("Faltam 10 minutos", `${lesson.title} está perto de encerrar.`, "bi-clock-history"),
          Math.max(0, (duration - 10) * 60000),
        );
        this.liveWarn5 = window.setTimeout(
          () => this.addNotification("Faltam 5 minutos", `Prepare o encerramento de ${lesson.title}.`, "bi-alarm"),
          Math.max(0, (duration - 5) * 60000),
        );
      },
      toggleActivity(a) {
        a.enabled = !a.enabled;
        this.publishNotification({
          title: a.enabled ? "Atividade liberada" : "Atividade bloqueada",
          message: a.enabled
            ? `${a.title} foi liberada para responder.`
            : `${a.title} foi bloqueada pelo professor.`,
          icon: a.enabled ? "bi-unlock" : "bi-lock",
          room: this.currentLiveLesson?.room || this.activeRoom?.name,
          roomId: this.currentLiveLesson?.roomId || this.activeRoom?.id,
          lessonId: this.currentLiveLesson?.id,
          role: "student",
          type: a.enabled ? "activity_enabled" : "activity_disabled",
        });
      },
      startActivity(a) {
        this.openActivityPlayer(a);
      },
      applyFilters() {
        this.appliedFilters = JSON.parse(JSON.stringify(this.filters));
        this.openFilters = false;
      },
      clearFilters() {
        this.filters = { rooms: [], types: [] };
        this.appliedFilters = { rooms: [], types: [] };
      },
      async installApp() {
        if (!this.installPromptEvent) {
          this.toast("Android: menu do navegador > Instalar app. iPhone: compartilhar > Adicionar à Tela de Início.", "info");
          return;
        }
        const promptEvent = this.installPromptEvent;
        this.installPromptEvent = null;
        promptEvent.prompt();
        const result = await promptEvent.userChoice.catch(() => ({ outcome: "dismissed" }));
        if (result.outcome === "accepted") {
          this.installDismissed = true;
          localStorage.setItem("ebd_install_dismissed", "1");
          this.toast("App instalado.", "success");
        }
      },
      dismissInstallBanner() {
        this.installDismissed = true;
        localStorage.setItem("ebd_install_dismissed", "1");
      },
      removeFilter(f) {
        this.appliedFilters.rooms = this.appliedFilters.rooms.filter(
          (x) => x !== f,
        );
        this.appliedFilters.types = this.appliedFilters.types.filter(
          (x) => x !== f,
        );
      },
      readNotification(n) {
        n.read = true;
        this.notificationOpen = false;
        if (n.type === "password_reset_request" && this.isAdmin) {
          this.userSearch = n.email || "";
          this.view = "users";
        }
        this.playSound();
      },
      markAllRead() {
        this.notifications.forEach((n) => (n.read = true));
      },
      addNotification(title, message, icon) {
        this.notifications.unshift({
          id: Date.now(),
          title,
          message,
          time: "Agora",
          icon,
          read: false,
        });
        this.notifyDevice(title, message, icon);
      },
      notifyDevice(title, message, icon = "bi-info-circle") {
        this.playSound();
        if (
          this.settings.push &&
          "Notification" in window &&
          Notification.permission === "granted"
        ) {
          navigator.serviceWorker
            ?.getRegistration?.()
            .then((registration) => {
              if (registration)
                return registration.showNotification(title, {
                  body: message,
                  icon: "./icons/icon.svg",
                  badge: "./icons/icon.svg",
                });
              return new Notification(title, {
                body: message,
                icon: "./icons/icon.svg",
              });
            })
            .catch(() => {
              try {
                new Notification(title, { body: message, icon: "./icons/icon.svg" });
              } catch (_) {}
            });
        }
      },
      async publishNotification(payload) {
        const notification = {
          id: payload.id || crypto.randomUUID(),
          ...payload,
          createdAt: new Date().toISOString(),
          ownerId: this.currentUser.id,
          visibility: "public",
          status: "active",
        };
        if (controller.apiClient.isConfigured && this.session?.token) {
          await controller.apiClient
            .upsertRecord(this.session.token, "notification", notification)
            .catch((error) => console.warn("Falha ao salvar notificacao", error));
        }
        if (this.notificationAppliesToUser(notification))
          this.addNotification(notification.title, notification.message, notification.icon);
      },
      async publishStudentNotification(payload) {
        return this.publishNotification(payload);
      },
      playSound() {
        if (!this.settings.sound) return;
        const ctx = new (window.AudioContext || window.webkitAudioContext)(),
          o = ctx.createOscillator(),
          g = ctx.createGain();
        o.type = "sine";
        o.frequency.setValueAtTime(660, ctx.currentTime);
        o.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.13);
        g.gain.setValueAtTime(0.001, ctx.currentTime);
        g.gain.exponentialRampToValueAtTime(0.09, ctx.currentTime + 0.02);
        g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.3);
        o.connect(g);
        g.connect(ctx.destination);
        o.start();
        o.stop(ctx.currentTime + 0.32);
      },
      showSuccess() {
        this.successBurst = true;
        this.playSound();
        setTimeout(() => (this.successBurst = false), 1600);
      },
      toast(message, type = "info") {
        const id = Date.now() + Math.random();
        this.toasts.push({ id, message, type });
        setTimeout(
          () => (this.toasts = this.toasts.filter((t) => t.id !== id)),
          3200,
        );
      },
      toggleNarration() {
        this.settings.narration = !this.settings.narration;
        this.saveSettings();
        if (this.settings.narration) this.speak("Narração ativada");
      },
      speak(text) {
        if (!("speechSynthesis" in window)) return;
        window.speechSynthesis.cancel();
        const u = new SpeechSynthesisUtterance(text);
        u.lang = "pt-BR";
        u.rate = 0.95;
        window.speechSynthesis.speak(u);
      },
      changeFont(delta) {
        this.settings.fontSize = Math.min(
          125,
          Math.max(85, this.settings.fontSize + delta * 5),
        );
        this.saveSettings();
      },
      loadSettings() {
        const s = localStorage.getItem("ebd_settings");
        if (s) this.settings = { ...this.settings, ...JSON.parse(s) };
        this.applySettings();
      },
      saveSettings() {
        localStorage.setItem("ebd_settings", JSON.stringify(this.settings));
        this.applySettings();
      },
      applySettings() {
        document.documentElement.style.setProperty(
          "--font-scale",
          this.settings.fontSize / 100,
        );
        document.documentElement.classList.toggle(
          "dark",
          this.settings.theme === "dark",
        );
        document.documentElement.classList.toggle(
          "reduced-motion",
          this.settings.reducedMotion,
        );
        document.documentElement.classList.toggle(
          "high-contrast",
          this.settings.highContrast,
        );
      },
      async requestPush() {
        if (!this.settings.push) {
          this.saveSettings();
          return;
        }
        if (!("Notification" in window)) {
          this.toast("Este navegador não oferece notificações push.", "error");
          this.settings.push = false;
          return;
        }
        const p = await Notification.requestPermission();
        this.settings.push = p === "granted";
        this.saveSettings();
        this.toast(
          p === "granted"
            ? "Notificações ativadas."
            : "Permissão não concedida.",
          p === "granted" ? "success" : "error",
        );
      },

      async importLessons(event) {
        const file = event.target.files?.[0];
        if (!file) return;
        try {
          let imported = await controller.lessonImporter.importFile(file);
          if (!Array.isArray(imported)) {
            const rooms = (imported.rooms || []).map((room) => ({
              ...room,
              id: room.id || crypto.randomUUID(),
              age: room.age || room.ageGroup || "",
              icon: room.icon || "bi-people",
              image:
                room.image ||
                "https://images.unsplash.com/photo-1524995997946-a1c2e315a42f?auto=format&fit=crop&w=900&q=75",
              ownerId: this.currentUser.id,
              visibility: "public",
            }));
            const users = (imported.users || []).map((user) => ({
              ...user,
              id: user.id || crypto.randomUUID(),
              avatar: user.avatar || DEFAULT_AVATAR,
              lastAccess: user.lastAccess || "Nunca",
            }));
            for (const room of rooms) {
              const index = this.rooms.findIndex((item) => item.id === room.id);
              if (index >= 0) this.rooms.splice(index, 1, room);
              else this.rooms.unshift(room);
              if (controller.apiClient.isConfigured && this.session?.token)
                await controller.apiClient.upsertRecord(
                  this.session.token,
                  "room",
                  room,
                );
            }
            for (const user of users) {
              const index = this.users.findIndex((item) => item.id === user.id);
              if (index >= 0) this.users.splice(index, 1, user);
              else this.users.push(user);
              if (user.role === "student" && !this.students.some((s) => s.id === user.id))
                this.students.push({
                  ...user,
                  present: false,
                  grade: "0,0",
                  attendance: 0,
                  missions: 0,
                });
              if (controller.apiClient.isConfigured && this.session?.token)
                await controller.apiClient.upsertRecord(
                  this.session.token,
                  "user",
                  user,
                );
            }
            imported = imported.lessons || [];
          }
          imported = imported.map((l) => ({
            ...l,
            id: l.id || crypto.randomUUID(),
            progress: Number(l.progress || 0),
            duration: Number(l.duration || 20),
            color: l.color || "#5b3cc4",
            image:
              l.image ||
              "https://images.unsplash.com/photo-1490730141103-6cac27aaab94?auto=format&fit=crop&w=900&q=75",
            activities: (l.activities || []).map((activity) =>
              Activity.normalize(activity),
            ),
            visibility: l.visibility || "public",
            creatorId: l.creatorId || this.currentUser.id,
            creatorName: l.creatorName || this.currentUser.name,
          }));
          const invalid = imported
            .map((lesson) => ({
              title: lesson.title || "Aula sem titulo",
              errors: new Lesson(lesson).validate(),
            }))
            .find((result) => result.errors.length);
          if (invalid)
            throw new Error(`${invalid.title}: ${invalid.errors[0]}`);
          this.lessons.unshift(...imported);
          if (controller.apiClient.isConfigured)
            for (const lesson of imported)
              await controller.apiClient.upsertRecord(
                this.session.token,
                "lesson",
                lesson,
              );
          this.toast(`${imported.length} aula(s) importada(s).`, "success");
        } catch (e) {
          this.toast(`Falha na importação: ${e.message}`, "error");
        } finally {
          event.target.value = "";
        }
      },
      parseCsv(text) {
        const rows = [];
        let row = [],
          cell = "",
          quoted = false;
        for (let i = 0; i < text.length; i++) {
          const c = text[i],
            n = text[i + 1];
          if (c === '"' && quoted && n === '"') {
            cell += '"';
            i++;
          } else if (c === '"') {
            quoted = !quoted;
          } else if (c === "," && !quoted) {
            row.push(cell);
            cell = "";
          } else if ((c === "\n" || c === "\r") && !quoted) {
            if (c === "\r" && n === "\n") i++;
            row.push(cell);
            if (row.some((v) => v.trim())) rows.push(row);
            row = [];
            cell = "";
          } else cell += c;
        }
        if (cell || row.length) {
          row.push(cell);
          rows.push(row);
        }
        const headers = rows.shift().map((h) => h.trim());
        return rows.map((r) =>
          Object.fromEntries(headers.map((h, i) => [h, (r[i] || "").trim()])),
        );
      },
      initTooltips() {
        const tip = document.getElementById("ebd-global-tooltip");
        if (!tip || this._tooltipReady) return;
        this._tooltipReady = true;
        const selector =
          "button,a,input,select,textarea,[role=button],label.btn,.lesson-card,.metric-card,.room-card";
        const describe = (el) => {
          if (el.dataset.tooltip) return el.dataset.tooltip;
          const id = el.id;
          const label =
            (id &&
              document.querySelector(`label[for="${CSS.escape(id)}"]`)
                ?.innerText) ||
            el.getAttribute("aria-label") ||
            el.getAttribute("title") ||
            el.placeholder ||
            el.innerText ||
            el.value ||
            "";
          const clean = label.replace(/\s+/g, " ").trim();
          const type = el.tagName.toLowerCase();
          if (type === "input")
            return clean
              ? `${clean}. Campo para inserir ou alterar esta informação.`
              : "Campo de preenchimento.";
          if (type === "select")
            return clean
              ? `${clean}. Selecione uma das opções disponíveis.`
              : "Lista de opções.";
          if (type === "textarea")
            return clean
              ? `${clean}. Área para escrever informações detalhadas.`
              : "Área de texto.";
          return clean
            ? `${clean}. Ative para executar esta ação.`
            : "Elemento interativo.";
        };
        const show = (el) => {
          if (!el.matches(selector) || el.disabled) return;
          if (el.closest(".modal-footer")) return;
          const text = describe(el);
          if (!text) return;
          el.setAttribute("aria-describedby", "ebd-global-tooltip");
          tip.textContent = text;
          tip.setAttribute("aria-hidden", "false");
          tip.classList.add("show");
          const r = el.getBoundingClientRect(),
            tr = tip.getBoundingClientRect();
          let left = Math.min(
            window.innerWidth - tr.width - 12,
            Math.max(12, r.left + r.width / 2 - tr.width / 2),
          );
          let top = r.top - tr.height - 10;
          if (top < 8) top = r.bottom + 10;
          tip.style.left = `${left}px`;
          tip.style.top = `${top}px`;
        };
        const hide = (el) => {
          tip.classList.remove("show");
          tip.setAttribute("aria-hidden", "true");
          el?.removeAttribute("aria-describedby");
        };
        document.addEventListener("mouseover", (e) => {
          const el = e.target.closest(selector);
          if (el) show(el);
        });
        document.addEventListener("mouseout", (e) => {
          const el = e.target.closest(selector);
          if (el && !el.contains(e.relatedTarget)) hide(el);
        });
        document.addEventListener("focusin", (e) => {
          const el = e.target.closest(selector);
          if (el) show(el);
        });
        document.addEventListener("focusout", (e) =>
          hide(e.target.closest(selector)),
        );
        document.addEventListener("pointerup", (e) => {
          if (e.pointerType !== "mouse") {
            const el = e.target.closest(selector);
            if (el) {
              show(el);
              clearTimeout(this._tipTimer);
              this._tipTimer = setTimeout(() => hide(el), 2400);
            }
          }
        });
        window.addEventListener("scroll", () => hide(), true);
        window.addEventListener("resize", () => hide());
      },
      async api(path, options = {}) {
        if (controller.apiClient.usesSupabase) {
          if (path.startsWith("/records") && options.method === "POST") {
            const body = JSON.parse(options.body || "{}");
            return controller.apiClient.createRecord(
              this.session.token,
              body.kind,
              body.payload,
            );
          }
          if (path.startsWith("/records"))
            return controller.apiClient.listRecords(this.session.token);
        }
        const r = await fetch(API_BASE + path, {
          ...options,
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${this.session?.token}`,
            ...options.headers,
          },
        });
        if (r.status === 401) {
          this.logout();
          throw new Error("Sessão expirada.");
        }
        if (!r.ok) throw new Error((await r.json()).message || "Erro na API");
        return r.json();
      },
    };
  }
}

