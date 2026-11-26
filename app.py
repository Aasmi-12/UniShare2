from flask import Flask, request, jsonify, send_from_directory
from flask_cors import CORS
import importlib
import os

app = Flask(__name__)
CORS(app)

UPLOAD_FOLDER = "uploads"

if not os.path.exists(UPLOAD_FOLDER):
    os.makedirs(UPLOAD_FOLDER)

app.config["UPLOAD_FOLDER"] = UPLOAD_FOLDER


# ==============================
# PostgreSQL Connection
# ==============================

def get_db_connection():
    try:
        psycopg2 = importlib.import_module("psycopg2")
    except ModuleNotFoundError as error:
        raise RuntimeError(
            "PostgreSQL driver is missing. Install it with 'pip install psycopg2-binary'."
        ) from error

    connection = psycopg2.connect(
        host="localhost",
        database="unishare",
        user="postgres",
        password="Aasmi@2005",
        port="5432"
    )

    return connection


# ==============================
# Home
# ==============================

@app.route("/")
def home():
    return "UniShare Backend is Running 🚀"


# ==============================
# SIGN UP
# ==============================

@app.route("/signup", methods=["POST"])
def signup():

    data = request.get_json()

    name = data.get("name")
    email = data.get("email")
    password = data.get("password")

    if not name or not email or not password:
        return jsonify({
            "message": "Please fill all fields."
        }), 400

    connection = None
    cursor = None

    try:

        connection = get_db_connection()
        cursor = connection.cursor()

        # Check whether email already exists
        cursor.execute(
            "SELECT id FROM users WHERE email = %s",
            (email,)
        )

        existing_user = cursor.fetchone()

        if existing_user:
            return jsonify({
                "message": "Email already registered."
            }), 409

        # Insert new user
        cursor.execute(
            """
            INSERT INTO users (name, email, password)
            VALUES (%s, %s, %s)
            """,
            (name, email, password)
        )

        connection.commit()

        return jsonify({
            "message": "Account created successfully!"
        }), 201

    except Exception as error:

        print("Database Error:", error)

        return jsonify({
            "message": "Database error occurred."
        }), 500

    finally:

        if cursor:
            cursor.close()

        if connection:
            connection.close()


# ==============================
# LOGIN
# ==============================

@app.route("/login", methods=["POST"])
def login():

    data = request.get_json()

    email = data.get("email")
    password = data.get("password")

    if not email or not password:
        return jsonify({
            "message": "Please enter email and password."
        }), 400

    connection = None
    cursor = None

    try:

        connection = get_db_connection()
        cursor = connection.cursor()

        cursor.execute(
            """
            SELECT id, name, email
            FROM users
            WHERE email = %s AND password = %s
            """,
            (email, password)
        )

        user = cursor.fetchone()

        if user:

            return jsonify({
                "message": "Login successful!",
                "user": {
                    "id": user[0],
                    "name": user[1],
                    "email": user[2]
                }
            }), 200

        else:

            return jsonify({
                "message": "Invalid email or password."
            }), 401

    except Exception as error:

        print("Database Error:", error)

        return jsonify({
            "message": "Database error occurred."
        }), 500

    finally:

        if cursor:
            cursor.close()

        if connection:
            connection.close()


# ==============================
# UPLOAD RESOURCE
# ==============================

@app.route("/upload-resource", methods=["POST"])
def upload_resource():

    title = request.form.get("title")
    subject = request.form.get("subject")
    semester = request.form.get("semester")
    category = request.form.get("category")
    uploaded_by = request.form.get("uploaded_by")

    file = request.files.get("file")

    if not title or not subject or not semester or not category:
        return jsonify({
            "message": "Please fill all fields."
        }), 400

    if not file:
        return jsonify({
            "message": "Please select a PDF file."
        }), 400

    if not file.filename.lower().endswith(".pdf"):
        return jsonify({
            "message": "Only PDF files are allowed."
        }), 400

    connection = None
    cursor = None

    try:

        file_name = file.filename

        file_path = os.path.join(
            app.config["UPLOAD_FOLDER"],
            file_name
        )

        file.save(file_path)

        connection = get_db_connection()
        cursor = connection.cursor()

        cursor.execute(
            """
            INSERT INTO resources
            (title, subject, semester, category, file_name, uploaded_by)
            VALUES (%s, %s, %s, %s, %s, %s)
            """,
            (
                title,
                subject,
                semester,
                category,
                file_name,
                uploaded_by
            )
        )

        connection.commit()

        return jsonify({
            "message": "Resource uploaded successfully!"
        }), 201

    except Exception as error:

        print("Upload Error:", error)

        return jsonify({
            "message": "Resource upload failed."
        }), 500

    finally:

        if cursor:
            cursor.close()

        if connection:
            connection.close()


# ==============================
# ALL RESOURCES
# ==============================

@app.route("/resources", methods=["GET"])
def get_resources():

    connection = None
    cursor = None

    try:

        connection = get_db_connection()
        cursor = connection.cursor()

        cursor.execute(
            """
            SELECT
                resources.id,
                resources.title,
                resources.subject,
                resources.semester,
                resources.category,
                resources.file_name,
                resources.created_at,
                users.name
            FROM resources
            LEFT JOIN users
            ON resources.uploaded_by = users.id
            ORDER BY resources.created_at DESC
            """
        )

        resources = cursor.fetchall()

        result = []

        for resource in resources:

            result.append({
                "id": resource[0],
                "title": resource[1],
                "subject": resource[2],
                "semester": resource[3],
                "category": resource[4],
                "file_name": resource[5],
                "created_at": resource[6],
                "uploaded_by": resource[7]
            })

        return jsonify(result), 200

    except Exception as error:

        print("Database Error:", error)

        return jsonify({
            "message": "Could not fetch resources."
        }), 500

    finally:

        if cursor:
            cursor.close()

        if connection:
            connection.close()


# ==============================
# MY UPLOADED RESOURCES
# ==============================

@app.route("/my-resources/<int:user_id>", methods=["GET"])
def get_my_resources(user_id):

    connection = None
    cursor = None

    try:

        connection = get_db_connection()
        cursor = connection.cursor()

        cursor.execute(
            """
            SELECT
                resources.id,
                resources.title,
                resources.subject,
                resources.semester,
                resources.category,
                resources.file_name,
                resources.created_at
            FROM resources
            WHERE resources.uploaded_by = %s
            ORDER BY resources.created_at DESC
            """,
            (user_id,)
        )

        resources = cursor.fetchall()

        result = []

        for resource in resources:

            result.append({
                "id": resource[0],
                "title": resource[1],
                "subject": resource[2],
                "semester": resource[3],
                "category": resource[4],
                "file_name": resource[5],
                "created_at": resource[6]
            })

        return jsonify(result), 200

    except Exception as error:

        print("Database Error:", error)

        return jsonify({
            "message": "Could not fetch your resources."
        }), 500

    finally:

        if cursor:
            cursor.close()

        if connection:
            connection.close()


# ==============================
# DELETE MY RESOURCE
# ==============================

@app.route("/delete-resource/<int:resource_id>", methods=["DELETE"])
def delete_resource(resource_id):

    connection = None
    cursor = None
    file_name = None

    try:

        connection = get_db_connection()
        cursor = connection.cursor()

        # First find the resource and its file
        cursor.execute(
            """
            SELECT file_name
            FROM resources
            WHERE id = %s
            """,
            (resource_id,)
        )

        resource = cursor.fetchone()

        if not resource:
            return jsonify({
                "message": "Resource not found."
            }), 404

        file_name = resource[0]

        # Delete database record
        cursor.execute(
            """
            DELETE FROM resources
            WHERE id = %s
            """,
            (resource_id,)
        )

        connection.commit()

        # Delete physical PDF file
        file_path = os.path.join(
            app.config["UPLOAD_FOLDER"],
            file_name
        )

        if os.path.exists(file_path):
            os.remove(file_path)

        return jsonify({
            "message": "Resource deleted successfully!"
        }), 200

    except Exception as error:

        if connection:
            connection.rollback()

        print("Delete Error:", error)

        return jsonify({
            "message": "Could not delete resource."
        }), 500

    finally:

        if cursor:
            cursor.close()

        if connection:
            connection.close()




# ==============================
# BOOKMARKS
# ==============================

@app.route("/bookmarks/<int:user_id>", methods=["GET"])
def get_bookmarks(user_id):
    connection = None
    cursor = None
    try:
        connection = get_db_connection()
        cursor = connection.cursor()
        cursor.execute(
            """
            SELECT resources.id, resources.title, resources.subject,
                   resources.semester, resources.category,
                   resources.file_name, resources.created_at, users.name
            FROM bookmarks
            JOIN resources ON bookmarks.resource_id = resources.id
            LEFT JOIN users ON resources.uploaded_by = users.id
            WHERE bookmarks.user_id = %s
            ORDER BY bookmarks.created_at DESC
            """,
            (user_id,)
        )
        rows = cursor.fetchall()
        result = []
        for row in rows:
            result.append({
                "id": row[0],
                "title": row[1],
                "subject": row[2],
                "semester": row[3],
                "category": row[4],
                "file_name": row[5],
                "created_at": row[6].isoformat() if row[6] else None,
                "uploaded_by": row[7]
            })
        return jsonify(result), 200
    except Exception as error:
        print("Get Bookmarks Error:", error)
        return jsonify({"message": "Could not fetch bookmarks."}), 500
    finally:
        if cursor:
            cursor.close()
        if connection:
            connection.close()


@app.route("/bookmarks", methods=["POST"])
def add_bookmark():
    data = request.get_json(silent=True) or {}
    user_id = data.get("user_id")
    resource_id = data.get("resource_id")

    if not user_id or not resource_id:
        return jsonify({
            "message": "user_id and resource_id are required."
        }), 400

    connection = None
    cursor = None
    try:
        connection = get_db_connection()
        cursor = connection.cursor()
        cursor.execute(
            """
            INSERT INTO bookmarks (user_id, resource_id)
            VALUES (%s, %s)
            ON CONFLICT (user_id, resource_id) DO NOTHING
            """,
            (user_id, resource_id)
        )
        connection.commit()
        return jsonify({"message": "Bookmark saved successfully."}), 201
    except Exception as error:
        if connection:
            connection.rollback()
        print("Add Bookmark Error:", error)
        return jsonify({"message": "Could not save bookmark."}), 500
    finally:
        if cursor:
            cursor.close()
        if connection:
            connection.close()


@app.route(
    "/bookmarks/<int:user_id>/<int:resource_id>",
    methods=["DELETE"]
)
def remove_bookmark(user_id, resource_id):
    connection = None
    cursor = None
    try:
        connection = get_db_connection()
        cursor = connection.cursor()
        cursor.execute(
            """
            DELETE FROM bookmarks
            WHERE user_id = %s AND resource_id = %s
            """,
            (user_id, resource_id)
        )
        deleted_count = cursor.rowcount
        connection.commit()

        if deleted_count == 0:
            return jsonify({"message": "Bookmark not found."}), 404

        return jsonify({"message": "Bookmark removed successfully."}), 200
    except Exception as error:
        if connection:
            connection.rollback()
        print("Remove Bookmark Error:", error)
        return jsonify({"message": "Could not remove bookmark."}), 500
    finally:
        if cursor:
            cursor.close()
        if connection:
            connection.close()


# ==============================
# SERVE UPLOADED PDF FILES
# ==============================

@app.route("/uploads/<path:filename>")
def serve_uploaded_file(filename):

    return send_from_directory(
        app.config["UPLOAD_FOLDER"],
        filename
    )

# ==================== RESOURCE LIKES ====================

# 1. Get like counts and the current user's like status
@app.route("/likes/<int:user_id>", methods=["GET"])
def get_resource_likes(user_id):
    conn = get_db_connection()
    cur = conn.cursor()

    try:
        cur.execute("""
            SELECT
                r.id AS resource_id,
                COUNT(rl.id) AS like_count,
                COALESCE(
                    BOOL_OR(rl.user_id = %s),
                    FALSE
                ) AS liked_by_user
            FROM resources r
            LEFT JOIN resource_likes rl
                ON r.id = rl.resource_id
            GROUP BY r.id
            ORDER BY r.id;
        """, (user_id,))

        rows = cur.fetchall()

        likes = [
            {
                "resource_id": row[0],
                "like_count": row[1],
                "liked_by_user": row[2]
            }
            for row in rows
        ]

        return jsonify(likes), 200

    except Exception as e:
        conn.rollback()
        return jsonify({"message": str(e)}), 500

    finally:
        cur.close()
        conn.close()


# 2. Like a resource
@app.route("/likes", methods=["POST"])
def like_resource():
    data = request.get_json(silent=True) or {}

    user_id = data.get("user_id")
    resource_id = data.get("resource_id")

    if not user_id or not resource_id:
        return jsonify({
            "message": "User ID and resource ID are required."
        }), 400

    conn = get_db_connection()
    cur = conn.cursor()

    try:
        cur.execute("""
            INSERT INTO resource_likes (user_id, resource_id)
            VALUES (%s, %s)
            ON CONFLICT (user_id, resource_id) DO NOTHING;
        """, (user_id, resource_id))

        conn.commit()

        return jsonify({
            "message": "Resource liked successfully."
        }), 200

    except Exception as e:
        conn.rollback()
        return jsonify({"message": str(e)}), 500

    finally:
        cur.close()
        conn.close()


# 3. Unlike a resource
@app.route(
    "/likes/<int:user_id>/<int:resource_id>",
    methods=["DELETE"]
)
def unlike_resource(user_id, resource_id):
    conn = get_db_connection()
    cur = conn.cursor()

    try:
        cur.execute("""
            DELETE FROM resource_likes
            WHERE user_id = %s AND resource_id = %s;
        """, (user_id, resource_id))

        conn.commit()

        return jsonify({
            "message": "Like removed successfully."
        }), 200

    except Exception as e:
        conn.rollback()
        return jsonify({"message": str(e)}), 500

    finally:
        cur.close()
        conn.close()
# ==============================
# RUN SERVER
# ==============================

if __name__ == "__main__":
    app.run(debug=True)