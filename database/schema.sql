CREATE TABLE IF NOT EXISTS students (
 id INT AUTO_INCREMENT PRIMARY KEY,
 name VARCHAR(100) NOT NULL,
 grade VARCHAR(20) NOT NULL,
 email VARCHAR(150) NOT NULL UNIQUE
);
CREATE TABLE IF NOT EXISTS attendance (
 student_id INT NOT NULL,
 attendance_date DATE NOT NULL,
 status ENUM('Present','Absent','Late') NOT NULL,
 PRIMARY KEY (student_id, attendance_date),
 FOREIGN KEY(student_id) REFERENCES students(id) ON DELETE CASCADE
);
INSERT IGNORE INTO students (name, grade, email) VALUES
 ('Aarav Demo','Grade 8','aarav@example.test'),
 ('Diya Demo','Grade 9','diya@example.test'),
 ('Neel Demo','Grade 8','neel@example.test'),
 ('Meera Demo','Grade 10','meera@example.test');