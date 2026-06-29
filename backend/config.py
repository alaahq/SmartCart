from datetime import timedelta

class _Settings:
    env = "dev"
    is_prod = False

    db = {
        "user": "SmartCart",                
        "password": "strongpassword",  
        "host": "127.0.0.1",        
        "database": "smartcart",
        "port": 3306,
    }

    flask = {
        "JWT_SECRET_KEY": "dev-change-me",
        "JWT_ACCESS_TOKEN_EXPIRES": timedelta(hours=8),
        "JWT_REFRESH_TOKEN_EXPIRES": timedelta(days=30),
    }

    cors_origins = "*"

settings = _Settings()
