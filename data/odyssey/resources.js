/* Cinco manuales iniciales para entrenadores personales. */
window.ODY_RESOURCES = (() => {
  const references = [
    {title:"ACSM — modelos de progresión",url:"https://pubmed.ncbi.nlm.nih.gov/19204579/"},
    {title:"OMS — actividad física",url:"https://www.who.int/news-room/fact-sheets/detail/physical-activity"}
  ];
  const guides = [
    ["evaluacion-entrenador","Evaluación inicial y alcance profesional","Evaluación","Recoger la información necesaria y decidir cuándo entrenar, adaptar o derivar.",
      ["Objetivo y contexto","Preguntas útiles","Banderas de derivación","Registro mínimo"],
      [
        ["Aclara el objetivo en palabras de la persona, su experiencia, tiempo disponible, entorno y preferencias. Resume el acuerdo en una frase observable para evitar expectativas ambiguas.","Explica qué puedes enseñar y qué situaciones necesitan evaluación sanitaria o nutricional individual."],
        ["Pregunta por experiencia de entrenamiento, molestias actuales, restricciones comunicadas por profesionales, sueño, disponibilidad y equipamiento. Evita solicitar diagnósticos que no necesitas.","Usa una tarea sencilla para observar control, tolerancia y comprensión. La prueba debe ayudar a elegir un punto de partida, no a impresionar."],
        ["Dolor torácico, desmayo, dificultad respiratoria desproporcionada, lesión aguda o síntomas inexplicados justifican detener la sesión y buscar orientación apropiada.","El entrenador no diagnostica ni promete curar. Documenta la razón de la pausa y los pasos acordados."],
        ["Conserva objetivo, ejercicios, series, repeticiones, carga o variante, esfuerzo percibido y observaciones breves. Pide permiso antes de grabar.","Registra solo información necesaria, protege su acceso y acuerda durante cuánto tiempo se conservará."]
      ]],
    ["programacion-entrenador","Cómo diseñar un programa de 8 semanas","Programación","Convertir un objetivo general en sesiones progresivas y revisables.",
      ["Define el resultado","Selecciona patrones","Dosifica y progresa","Revisa el bloque"],
      [
        ["Escoge una prioridad principal y una medida de proceso, como completar tres sesiones semanales. Evita prometer una cifra de peso o músculo.","Alinea días, duración y equipamiento con la vida real de la persona."],
        ["Cubre sentadilla, bisagra, empuje, tracción, locomoción y control del tronco con variantes tolerables. No necesitas usar todos los patrones en cada sesión.","Mantén suficientes ejercicios durante el bloque para que la práctica sea comparable."],
        ["Empieza con volumen moderado y margen de esfuerzo. Añade repeticiones antes de carga cuando la técnica sea estable.","Usa una semana más ligera si la fatiga, el sueño o el rendimiento empeoran de forma sostenida."],
        ["Compara asistencia, tolerancia, ejecución y registros. Decide qué conservar, qué simplificar y qué necesita otro bloque.","Entrega una síntesis breve que la persona pueda entender y utilizar."]
      ]],
    ["tecnica-feedback","Enseñar técnica y dar feedback","Coaching","Dar indicaciones claras sin saturar ni crear miedo al movimiento.",
      ["Demuestra la tarea","Una indicación a la vez","Usa alternativas","Cierra con autonomía"],
      [
        ["Explica el objetivo de la tarea, muestra un recorrido y pide una repetición de prueba. Asegura primero el entorno y los apoyos.","Describe lo que quieres que ocurra con palabras concretas y breves."],
        ["Prioriza el cambio que más afecta control o seguridad. Deja que la persona pruebe varias repeticiones antes de añadir otra indicación.","Combina una observación específica con la siguiente acción."],
        ["Reduce carga, recorrido o complejidad si la tarea no es repetible. Una alternativa no es un castigo y puede ser la mejor elección permanente.","Evita presentar una única forma corporal como universal."],
        ["Pide a la persona que explique la señal que le funcionó. Registra esa frase para la próxima sesión.","El objetivo es que pueda reconocer y ajustar la tarea con menos ayuda."]
      ]],
    ["adherencia-comunicacion","Adherencia, comunicación y seguimiento","Adherencia","Construir un sistema que sobreviva a semanas imperfectas.",
      ["Acuerdo realista","Plan de mínimos","Conversaciones de revisión","Ajustes sin culpa"],
      [
        ["Negocia frecuencia, horario, canal y expectativas de respuesta. Un plan de tres días debe incluir qué hacer si solo caben dos.","Elige acciones que la persona pueda repetir con sus recursos actuales."],
        ["Define una versión corta de cada sesión con los movimientos prioritarios. Mantener una práctica reducida puede ser más útil que abandonar la semana.","Distingue entre mínimo sostenible y esfuerzo máximo."],
        ["Pregunta qué facilitó y qué dificultó cumplir el plan. Revisa hechos antes de atribuir falta de motivación.","Celebra conductas concretas y usa el registro para decidir el siguiente ajuste."],
        ["Reduce complejidad, volumen o frecuencia cuando el plan compite con demasiadas demandas. Retoma desde la siguiente oportunidad disponible.","Evita compensaciones punitivas por sesiones perdidas."]
      ]],
    ["negocio-entrenador","Servicio profesional para entrenadores","Profesión","Organizar alcance, sesiones, privacidad y mejora del servicio.",
      ["Define la oferta","Proceso del cliente","Información y privacidad","Calidad continua"],
      [
        ["Explica a quién ayudas, qué incluye el servicio, duración, precio, cancelaciones y límites. Evita afirmaciones médicas o resultados garantizados.","Diferencia sesión, programación, seguimiento y disponibilidad entre sesiones."],
        ["Diseña un recorrido simple: consulta, evaluación, propuesta, inicio, revisión y cierre. Entrega por escrito los próximos pasos.","Usa recordatorios y plantillas para reducir errores repetidos."],
        ["Solicita solo datos necesarios para prestar el servicio. Protege historiales, vídeos y contactos, y obtiene permiso para compartir cualquier material.","Separa testimonios autorizados de notas privadas."],
        ["Revisa asistencia, comprensión, incidentes y resultados de proceso. Pide feedback con preguntas concretas y cambia una parte cada vez.","Mantén formación continua y una red de profesionales a quienes derivar cuando sea necesario."]
      ]]
  ];
  return guides.map(([id,title,category,objective,headings,paragraphs]) => ({
    id,title,category,objective,reviewed:"2026-11-17",
    intro:"Manual práctico de GRIEGOS ODYSSEY para aplicar una idea por vez, documentar decisiones y trabajar dentro del alcance profesional.",
    sections:headings.map((heading,index)=>({heading,paragraphs:paragraphs[index]})),
    limitations:"Material educativo general. No sustituye certificación, supervisión profesional, evaluación médica, asesoría legal ni requisitos locales aplicables.",
    references
  }));
})();
