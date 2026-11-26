/* Biblioteca inicial de ODYSSEY. Cada objetivo contiene cinco programas originales. */
window.ODY_PROGRAMS = (() => {
  const row = (exercise, sets, reps, rest = "90–120 s", intensity = "Deja 2–3 repeticiones posibles") =>
    ({ exercise, sets, reps, rest, intensity });
  const session = (name, rows) => ({ name, rows });
  const references = [
    { title: "ACSM — modelos de progresión para adultos sanos", url: "https://pubmed.ncbi.nlm.nih.gov/19204579/" },
    { title: "OMS — actividad física", url: "https://www.who.int/news-room/fact-sheets/detail/physical-activity" }
  ];
  const common = {
    reviewed: "2026-11-17", references,
    precautions: "Programa educativo para adultos sanos. Detén la sesión ante dolor agudo, mareo, dolor torácico o dificultad respiratoria inusual. Las lesiones, enfermedades, embarazo y restricciones de movimiento requieren adaptación profesional.",
    warmup: "Empieza con 5–8 minutos de movimiento suave, practica los recorridos sin carga y realiza 1–3 series de aproximación del primer ejercicio. Esas series no cuentan como trabajo.",
    recovery: "Distribuye las sesiones exigentes y deja recuperación suficiente para repetir la técnica. Ajusta series o carga si el sueño, el rendimiento o la tolerancia empeoran durante varias sesiones.",
    progression: [
      { title: "Semanas 1–2", text: "Aprende el recorrido y empieza en el extremo inferior del rango. Conserva unas tres repeticiones posibles." },
      { title: "Semanas 3–5", text: "Añade repeticiones dentro del rango cuando mantengas la técnica. Registra carga, repeticiones y esfuerzo." },
      { title: "Semanas 6–7", text: "Al completar el extremo superior dos veces con control, usa el menor incremento disponible y vuelve al rango inferior." },
      { title: "Semana final", text: "Reduce una serie si acumulas fatiga y compara tus registros. Repite el bloque o cambia de nivel según adherencia y recuperación." }
    ]
  };
  const supplements = {
    "Hipertrofia": [
      { name: "Proteína whey", use: "Opción práctica cuando la alimentación habitual no cubre la proteína prevista.", query: "whey" },
      { name: "Creatina monohidratada", use: "Opción estudiada para esfuerzos repetidos de alta intensidad.", query: "creatina" }
    ],
    "Recomposición corporal": [
      { name: "Proteína whey", use: "Puede facilitar una toma de proteína dentro del plan alimentario.", query: "whey" },
      { name: "Creatina monohidratada", use: "Puede complementar el trabajo de fuerza y el seguimiento del rendimiento.", query: "creatina" }
    ],
    "Pérdida de peso": [
      { name: "Proteína whey", use: "Solo como recurso de conveniencia dentro de una alimentación suficiente.", query: "whey" },
      { name: "Pomo o termo", use: "Ayuda a organizar la hidratación durante caminatas y sesiones.", query: "pomo" }
    ],
    "Fuerza": [
      { name: "Creatina monohidratada", use: "Opción con evidencia para tareas breves y repetidas de alta intensidad.", query: "creatina" },
      { name: "Proteína whey", use: "Útil por conveniencia si cuesta organizar una fuente de proteína.", query: "whey" }
    ],
    "Híbrido": [
      { name: "Creatina monohidratada", use: "Puede complementar el componente de fuerza.", query: "creatina" },
      { name: "Amino Energy", use: "Producto con cafeína. Revisa etiqueta, tolerancia y horario antes de considerarlo.", query: "amino energy" }
    ]
  };
  const templates = {
    "Hipertrofia": [
      session("Torso A", [row("bench",3,"6–10","120 s"),row("row",3,"8–12"),row("overhead",2,"8–12"),row("pulldown",2,"10–12"),row("curl",2,"10–15","60–90 s"),row("triceps",2,"10–15","60–90 s")]),
      session("Pierna A", [row("squat",3,"8–12","120 s"),row("hinge",3,"8–10","120 s"),row("legcurl",2,"10–15"),row("calf",3,"10–15","60–90 s"),row("plank",2,"20–40 s","60 s")]),
      session("Torso B", [row("pulldown",3,"8–12"),row("bench",3,"8–12"),row("row",2,"10–12"),row("lateral",3,"12–15","60–90 s"),row("curl",2,"10–15","60–90 s"),row("triceps",2,"10–15","60–90 s")]),
      session("Pierna B", [row("legpress",3,"10–12","120 s"),row("lunge",2,"8–10 por lado"),row("legcurl",3,"10–15"),row("bridge",2,"10–15"),row("calf",2,"12–15","60–90 s")]),
      session("Cuerpo completo", [row("squat",3,"8–12"),row("bench",3,"8–12"),row("row",3,"8–12"),row("hinge",2,"8–10"),row("lateral",2,"12–15")])
    ],
    "Recomposición corporal": [
      session("Fuerza global A", [row("squat",3,"8–10"),row("bench",3,"8–10"),row("row",3,"10–12"),row("hinge",2,"8–10"),row("walk",1,"12–20 min","Según necesidad","Ritmo conversacional")]),
      session("Fuerza global B", [row("legpress",3,"10–12"),row("pulldown",3,"8–12"),row("overhead",2,"8–10"),row("bridge",2,"10–12"),row("deadbug",2,"8 por lado","60 s")]),
      session("Volumen moderado", [row("lunge",2,"8 por lado"),row("bench",2,"10–12"),row("row",2,"10–12"),row("legcurl",2,"12–15"),row("walk",1,"15–25 min","Según necesidad","Ritmo cómodo")]),
      session("Fuerza global C", [row("hinge",3,"6–10","120 s"),row("pushup",3,"8–15"),row("pulldown",3,"8–12"),row("step",2,"8 por lado"),row("plank",2,"20–40 s","60 s")]),
      session("Actividad continua", [row("walk",1,"25–40 min","Según necesidad","Puedes mantener una conversación"),row("bird",2,"8 por lado","60 s"),row("deadbug",2,"8 por lado","60 s")])
    ],
    "Pérdida de peso": [
      session("Circuito técnico A", [row("chairsquat",3,"8–12","60–90 s"),row("pushup",3,"6–12","60–90 s"),row("bandrow",3,"10–15","60–90 s"),row("bridge",2,"10–15"),row("walk",1,"12–20 min","Según necesidad","Ritmo conversacional")]),
      session("Caminata progresiva", [row("walk",1,"25–40 min","Según necesidad","Ritmo cómodo"),row("calf",2,"12–15","60 s"),row("bird",2,"6–8 por lado","60 s")]),
      session("Circuito técnico B", [row("step",3,"6–10 por lado","60–90 s"),row("overhead",2,"8–12"),row("row",3,"10–12"),row("hinge",2,"8–10"),row("deadbug",2,"8 por lado","60 s")]),
      session("Fuerza sencilla", [row("squat",3,"8–12"),row("bench",3,"8–12"),row("pulldown",3,"8–12"),row("legcurl",2,"10–15"),row("plank",2,"20–30 s","60 s")]),
      session("Actividad flexible", [row("walk",1,"20–35 min","Según necesidad","Alterna 3 min cómodos y 1 min algo más rápido"),row("bridge",2,"12–15"),row("deadbug",2,"8 por lado","60 s")])
    ],
    "Fuerza": [
      session("Base A", [row("squat",3,"5–8","150–180 s"),row("bench",3,"5–8","150–180 s"),row("row",3,"8–10","120 s"),row("plank",2,"20–40 s","60 s")]),
      session("Base B", [row("hinge",3,"5–8","150–180 s"),row("overhead",3,"5–8","150 s"),row("pulldown",3,"6–10","120 s"),row("lunge",2,"6–8 por lado","90 s")]),
      session("Base C", [row("legpress",3,"6–10","150 s"),row("bench",3,"6–8","150 s"),row("row",3,"6–10","120 s"),row("bridge",2,"8–12","90 s")]),
      session("Técnica y volumen", [row("squat",3,"6–8","150 s"),row("overhead",3,"6–8","150 s"),row("legcurl",3,"8–12","90 s"),row("pulldown",3,"8–10","120 s")]),
      session("Apoyo general", [row("hinge",3,"6–8","150 s"),row("pushup",3,"8–15","90 s"),row("bandrow",3,"10–15","90 s"),row("deadbug",2,"8 por lado","60 s")])
    ],
    "Híbrido": [
      session("Fuerza A", [row("squat",3,"5–8","150 s"),row("bench",3,"6–10","120 s"),row("row",3,"8–12"),row("deadbug",2,"8 por lado","60 s")]),
      session("Base aeróbica", [row("walk",1,"30–45 min","Según necesidad","Ritmo conversacional estable"),row("calf",2,"12–15","60 s")]),
      session("Fuerza B", [row("hinge",3,"5–8","150 s"),row("overhead",3,"6–10","120 s"),row("pulldown",3,"8–12"),row("lunge",2,"8 por lado")]),
      session("Intervalos controlados", [row("walk",1,"24–32 min","Según necesidad","Alterna 3 min cómodos y 1 min vivo, sin llegar al máximo"),row("bird",2,"8 por lado","60 s")]),
      session("Fuerza C", [row("legpress",3,"8–12","120 s"),row("pushup",3,"8–15"),row("row",3,"8–12"),row("bridge",2,"10–15"),row("plank",2,"20–40 s","60 s")])
    ]
  };
  const variants = {
    "Hipertrofia": [
      ["hipertrofia-inicio","Hipertrofia · cuerpo completo","Principiante",3,8,"Gimnasio","Cuerpo completo"],
      ["hipertrofia-torso-pierna","Hipertrofia · torso y pierna","Intermedio",4,8,"Gimnasio","Torso/pierna"],
      ["hipertrofia-cinco-dias","Hipertrofia · frecuencia alta","Avanzado",5,10,"Gimnasio","Frecuencia alta"],
      ["hipertrofia-casa","Hipertrofia · material básico","Principiante",3,8,"Casa","Material básico"],
      ["hipertrofia-minimalista","Hipertrofia · cuatro movimientos","Intermedio",4,6,"Gimnasio","Minimalista"]
    ],
    "Recomposición corporal": [
      ["recomposicion-inicio","Recomposición · punto de partida","Principiante",3,8,"Gimnasio","Fuerza y actividad"],
      ["recomposicion-cuatro","Recomposición · cuatro días","Intermedio",4,10,"Gimnasio","Torso/pierna"],
      ["recomposicion-casa","Recomposición · desde casa","Principiante",3,8,"Casa","Banda y peso corporal"],
      ["recomposicion-express","Recomposición · sesiones breves","Intermedio",4,6,"Gimnasio","30–45 minutos"],
      ["recomposicion-progresiva","Recomposición · progresión larga","Intermedio",5,12,"Mixto","Fuerza y caminata"]
    ],
    "Pérdida de peso": [
      ["perdida-inicio","Pérdida de peso · inicio activo","Principiante",3,8,"Casa","Bajo impacto"],
      ["perdida-fuerza","Pérdida de peso · fuerza base","Principiante",4,10,"Gimnasio","Fuerza y caminata"],
      ["perdida-caminata","Pérdida de peso · caminar y fortalecer","Principiante",5,8,"Mixto","Actividad diaria"],
      ["perdida-intermedio","Pérdida de peso · nivel intermedio","Intermedio",4,8,"Gimnasio","Circuitos controlados"],
      ["perdida-sostenible","Pérdida de peso · bloque sostenible","Intermedio",5,12,"Mixto","Fuerza y resistencia"]
    ],
    "Fuerza": [
      ["fuerza-inicial","Fuerza · base de tres días","Principiante",3,8,"Gimnasio","Cuerpo completo"],
      ["fuerza-cuatro","Fuerza · torso y pierna","Intermedio",4,10,"Gimnasio","Torso/pierna"],
      ["fuerza-casa","Fuerza · material básico","Principiante",3,8,"Casa","Banda y mancuernas"],
      ["fuerza-express","Fuerza · sesiones concentradas","Intermedio",4,6,"Gimnasio","45 minutos"],
      ["fuerza-cinco","Fuerza · práctica frecuente","Avanzado",5,10,"Gimnasio","Frecuencia alta"]
    ],
    "Híbrido": [
      ["hibrido-inicio","Híbrido · fuerza y base aeróbica","Principiante",3,8,"Mixto","Fuerza y resistencia"],
      ["hibrido-cuatro","Híbrido · cuatro días","Intermedio",4,8,"Mixto","Fuerza y carrera"],
      ["hibrido-cinco","Híbrido · bloque completo","Intermedio",5,10,"Mixto","Rendimiento general"],
      ["hibrido-casa","Híbrido · desde casa","Principiante",4,8,"Casa","Peso corporal y caminata"],
      ["hibrido-avanzado","Híbrido · frecuencia alta","Avanzado",5,12,"Mixto","Fuerza y resistencia"]
    ]
  };
  const equipment = place => place === "Casa" ? ["Banda","Silla estable","Mancuernas opcionales"] :
    place === "Mixto" ? ["Mancuernas","Banco","Calzado cómodo"] : ["Mancuernas","Banco","Polea","Máquinas"];
  return Object.entries(variants).flatMap(([goal, rows]) => rows.map(v => ({
    ...common,
    id: v[0], name: v[1], goal, level: v[2], days: v[3], duration: v[4],
    place: v[5], specialty: v[6], equipment: equipment(v[5]),
    summary: `${v[4]} semanas con ${v[3]} sesiones semanales. La estructura prioriza ${goal.toLowerCase()} mediante progresión gradual, registro y recuperación.`,
    sessions: templates[goal].slice(0, v[3]).map((item, day) => ({...item, name: `Día ${day + 1} · ${item.name}`})),
    supplements: supplements[goal]
  })));
})();
