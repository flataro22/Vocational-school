# Shared system diagrams

These are one set of diagrams for the Vocational Portal website and mobile app. Both clients use the same portal workflows and MySQL database model; the diagrams are not separate versions for each interface.

## Diagrams

- [Use case diagram (SVG)](./use-case.svg) - open in a browser, image viewer, or insert into a report.
- [ER diagram (SVG)](./er-diagram.svg) - vector image of the shared database entities and relationships.
- [Use case source (PlantUML)](./use-case.puml)
- [ER source (PlantUML)](./er-diagram.puml)

The ER diagram is based on `schema/vocational-database.sql` and the mobile app's `vocational-backend/db/migrations/004_portal_academic_lifecycle.sql`. Compatibility tables are shown in pale gold. Website-only email delivery and programme-interest tables are excluded so the data model remains shared. `STUDENT_GRADES.course_unit_id` and `term_id` are shown as logical links because the website adds those columns without declaring database foreign keys. The export also makes `STUDENT_GRADES.enrollment_id` unique, so it permits at most one grade record per enrollment.

The system currently supports account creation, but programme-interest capture is website-only. This preference is intentionally not shown as a shared ER entity or cross-platform use case.
