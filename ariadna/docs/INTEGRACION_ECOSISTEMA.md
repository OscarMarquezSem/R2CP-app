# Ariadna dentro de Olimpo, el ecosistema R²CP Elite

Acordado con Oscar (dic 2026), a partir del Plan Maestro de Desarrollo v4.0:

**Nombre del ecosistema: Olimpo** (el lugar donde viven los dioses: Ariadna, Edalo y Efesto viven dentro de él). Ágora queda como posible nombre de los micrositios de compradores y vendedores.

- **Ariadna es parte del ecosistema**, no al revés. Cubre los pilares **Capacitar** y **Retener** (y la parte de hábitos de **Producir**) del Dashboard Director. El ecosistema aporta lo que Ariadna no tiene: CRM comercial, producción a fondo, posventa, referidos, portales y entrenador con IA, sobre todo para asesores experimentados.
- **Ariadna sigue como está planeada** (PHP + MySQL en Hostinger): Mi Mapa, Consolidación y Escalamiento. La integración se hará más adelante.

## Para que la integración futura sea fácil

1. Cada registro de Ariadna pertenece a una oficina (`office_id`): igual que la separación por oficina del plan.
2. **Ariadna sí registra a los clientes del asesor** (corrección de Oscar): propietarios y compradores, con los datos mínimos, porque el ecosistema los usa para crear el micrositio de cada comprador y vendedor y para arrancar su posventa. Ariadna es la puerta de entrada de esos datos; el ecosistema hace el micrositio, la posventa y los referidos. Diseño pendiente de acordar (campos, quién los ve, consentimiento del cliente).
3. Conexión prevista: Ariadna le pasa al ecosistema los clientes registrados; el CRM le pasa a Ariadna los números del día (contactos, citas, captaciones, operaciones); Ariadna le pasa al Dashboard Director el avance de capacitación, Retos, semáforo y la meta de Mi Mapa.
4. Un solo inicio de sesión para director, gerente y TL; el asesor puede seguir entrando con su enlace.

## Pendiente de decidir (cuando se integre)

- **Ingresos:** en Ariadna solo los ve el asesor, cifrados. El plan pone comisiones en Producción, a la vista del director.
- **Roles:** Ariadna usa Director, Gerente y Team Leader; el plan, Director, Coordinador y Asesor.
- **Piloto Top Properties:** si usa Ariadna, sus datos sirven de línea base.
