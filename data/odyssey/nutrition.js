/* Cinco planes alimentarios educativos por categorías, porciones y macronutrientes. */
window.ODY_NUTRITION = (() => {
  const references = [
    {title:"OMS — alimentación saludable",url:"https://www.who.int/news-room/fact-sheets/detail/healthy-diet"},
    {title:"NIH ODS — suplementos y rendimiento",url:"https://ods.od.nih.gov/factsheets/ExerciseAndAthleticPerformance-HealthProfessional/"}
  ];
  const plans = [
    ["alimentacion-hipertrofia","Plan alimentario para hipertrofia","Hipertrofia","Organizar energía y proteína alrededor de un bloque orientado a ganar masa muscular.","Ligero superávit orientativo que debe revisarse con el progreso","Proteína distribuida entre varias tomas; carbohidratos suficientes para entrenar; grasas para completar energía","3 comidas principales y 1–2 apoyos según horario"],
    ["alimentacion-recomposicion","Plan alimentario para recomposición","Recomposición","Organizar comidas consistentes mientras se progresa en fuerza y se observa la composición corporal.","Mantenimiento aproximado como punto de partida","Proteína prioritaria; carbohidratos alrededor de las sesiones; grasas moderadas","3–4 momentos alimentarios estables"],
    ["alimentacion-perdida","Plan alimentario para pérdida de peso","Pérdida de peso","Crear una estructura saciante y sostenible sin listas rígidas de alimentos.","Déficit moderado que preserve energía y adherencia","Proteína y vegetales presentes con frecuencia; carbohidratos ajustados a actividad; grasas medidas","3 comidas principales y apoyo opcional"],
    ["alimentacion-fuerza","Plan alimentario para fuerza","Fuerza","Sostener sesiones exigentes, recuperación y progresión de cargas.","Mantenimiento o ligero superávit según objetivo y evolución","Proteína repartida; carbohidratos suficientes antes y después de entrenar; grasas estables","3 comidas y 1–2 apoyos alrededor del entrenamiento"],
    ["alimentacion-hibrida","Plan alimentario para rendimiento híbrido","Híbrido","Coordinar combustible para fuerza y resistencia sin convertir el plan en un menú fijo.","Ajuste por carga semanal y duración de las sesiones","Carbohidratos variables según demanda; proteína estable; grasas alejadas de tomas muy próximas al ejercicio si afectan tolerancia","3 comidas, apoyo previo y recuperación posterior cuando haga falta"]
  ];
  return plans.map(([id,title,category,objective,energy,macros,pattern]) => ({
    id,title,category,objective,reviewed:"2026-11-17",
    intro:"Esta plantilla trabaja con categorías y porciones ajustables. Empieza por las calculadoras de metabolismo y gasto de ODYSSEY, interpreta el resultado como una estimación y revísalo con la respuesta real de varias semanas.",
    sections:[
      {heading:"1. Calcula un punto de partida",paragraphs:[
        "Usa las calculadoras de metabolismo basal y gasto diario de ODYSSEY. Introduce datos actuales y conserva el resultado como referencia, porque ninguna fórmula conoce por completo tu actividad, digestión o contexto.",
        energy + ". Evita cambios extremos. Observa peso, rendimiento, hambre, recuperación y adherencia durante dos o tres semanas antes de ajustar."
      ]},
      {heading:"2. Distribuye los macronutrientes",paragraphs:[
        macros + ". La calculadora de macronutrientes ayuda a convertir porcentajes en gramos y a comprobar que las cifras sean coherentes.",
        "No copies una cantidad universal. Enfermedad, embarazo, alergias, trastornos de la conducta alimentaria o necesidades clínicas requieren atención individual."
      ]},
      {heading:"3. Construye cada porción por categorías",bullets:[
        "Proteína: 1 porción del tamaño aproximado de la palma; ajusta el número de porciones a tu cálculo y tolerancia.",
        "Carbohidratos: 1 porción del tamaño aproximado de un puño o mano ahuecada; añade o reduce según demanda de entrenamiento.",
        "Vegetales o frutas: 1–2 puños para variedad, fibra y micronutrientes.",
        "Grasas: 1 porción del tamaño aproximado del pulgar; considera también las grasas presentes en otras categorías.",
        "Líquidos: planifica agua y bebidas habituales según clima, duración, sudoración y tolerancia."
      ],paragraphs:["Las referencias visuales ayudan a servir, pero no equivalen a gramos exactos. Si necesitas precisión, usa el peso o la etiqueta del alimento y mantén la misma unidad."]},
      {heading:"4. Organiza el día",paragraphs:[
        pattern + ". Cada momento combina las categorías necesarias sin exigir alimentos concretos.",
        "Antes de entrenar, prioriza una combinación tolerable de carbohidratos y proteína. Después, retoma una comida normal con proteína, carbohidratos y líquidos. Ajusta tiempo y tamaño según comodidad."
      ]},
      {heading:"5. Revisa y ajusta",bullets:[
        "Registra durante una semana horarios, categorías, energía, hambre y rendimiento.",
        "Revisa el promedio de varias mediciones, no un solo día.",
        "Cambia una variable pequeña, como una porción de carbohidrato o grasa, y observa otras dos semanas.",
        "Mantén variedad, moderación, seguridad alimentaria y una estructura que puedas sostener."
      ]},
      {heading:"Suplementación opcional",paragraphs:[
        "La proteína whey puede ser una opción de conveniencia y la creatina monohidratada puede complementar objetivos de fuerza o esfuerzos repetidos. Ninguna sustituye una alimentación suficiente.",
        "Lee la etiqueta, revisa ingredientes y cafeína, evita duplicar productos y consulta a un profesional ante medicación, enfermedad, embarazo o dudas de tolerancia."
      ]}
    ],
    limitations:"Plan general para adultos sanos. No prescribe calorías ni alimentos individuales y no aborda enfermedades, alergias, embarazo o trastornos alimentarios.",
    references,
    store:{category:"suplementos",subcategory:category==="Pérdida de peso"?"proteinas":"creatinas"}
  }));
})();
