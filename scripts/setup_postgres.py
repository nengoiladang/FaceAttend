import psycopg2

def init_postgres_schema():
    print("--- KHỞI TẠO SCHEMA POSTGRESQL ---")
    try:
        # Kết nối tới PostgreSQL Server trên Docker
        conn = psycopg2.connect(
            dbname="attendance_db",
            user="admin123",
            password="admin123",
            host="localhost",
            port="5432"
        )
        conn.autocommit = True
        cursor = conn.cursor()

        # Câu lệnh SQL tạo các bảng
        sql_commands = """
        -- 1. Bảng Users
        CREATE TABLE IF NOT EXISTS users (
            id SERIAL PRIMARY KEY,
            role VARCHAR(50) NOT NULL,
            username VARCHAR(100) UNIQUE NOT NULL,
            password_hash VARCHAR(255) NOT NULL
        );

        -- 2. Bảng Classes
        CREATE TABLE IF NOT EXISTS classes (
            id SERIAL PRIMARY KEY,
            name VARCHAR(150) NOT NULL,
            teacher_id INT REFERENCES users(id),
            schedule VARCHAR(255)
        );

        -- 3. Bảng Students
        CREATE TABLE IF NOT EXISTS students (
            id SERIAL PRIMARY KEY,
            name VARCHAR(150) NOT NULL,
            student_code VARCHAR(50) UNIQUE NOT NULL,
            class_id INT REFERENCES classes(id),
            avatar_path VARCHAR(255)
        );

        -- 4. Bảng Sessions (Phiên điểm danh)
        CREATE TABLE IF NOT EXISTS sessions (
            id SERIAL PRIMARY KEY,
            class_id INT REFERENCES classes(id),
            opened_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
            closed_at TIMESTAMP,
            status VARCHAR(50) DEFAULT 'OPEN'
        );

        -- 5. Bảng Attendance_logs
        CREATE TABLE IF NOT EXISTS attendance_logs (
            id SERIAL PRIMARY KEY,
            session_id INT REFERENCES sessions(id),
            student_id INT REFERENCES students(id),
            timestamp TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
            confidence FLOAT,
            image_path VARCHAR(255)
        );
        """

        # Thực thi tạo bảng
        cursor.execute(sql_commands)
        print("[THÀNH CÔNG] Đã tạo xong 5 bảng: users, classes, students, sessions, attendance_logs!")

    except Exception as e:
        print(f"Lỗi kết nối hoặc thực thi PostgreSQL: {e}")
    finally:
        if conn:
            cursor.close()
            conn.close()

if __name__ == "__main__":
    init_postgres_schema()