/**
 * Flappy Bird - Main Game Logic
 * Complete game with procedural graphics, particles, and sound
 */

class Particle {
    constructor(x, y, type) {
        this.x = x;
        this.y = y;
        this.type = type;
        this.life = 1.0;
        
        if (type === 'score') {
            this.vx = (Math.random() - 0.5) * 4;
            this.vy = -Math.random() * 3 - 1;
            this.size = Math.random() * 4 + 2;
            this.color = `hsl(${Math.random() * 60 + 30}, 100%, 70%)`;
        } else if (type === 'hit') {
            this.vx = (Math.random() - 0.5) * 8;
            this.vy = (Math.random() - 0.5) * 8;
            this.size = Math.random() * 3 + 1;
            this.decay = 0.03 + Math.random() * 0.02;
        }
    }

    update() {
        this.x += this.vx;
        this.y += this.vy;
        
        if (this.type === 'score') {
            this.life -= 0.02;
            this.vy -= 0.1; // float up faster
        } else if (this.type === 'hit') {
            this.life -= this.decay;
            this.vy += 0.15; // gravity
        }
    }

    draw(ctx) {
        ctx.globalAlpha = Math.max(0, this.life);
        ctx.fillStyle = this.color || '#ffd700';
        ctx.fillRect(Math.floor(this.x), Math.floor(this.y), Math.ceil(this.size), Math.ceil(this.size));
        ctx.globalAlpha = 1.0;
    }

    isDead() {
        return this.life <= 0;
    }
}

class Game {
    constructor() {
        this.canvas = document.getElementById('gameCanvas');
        this.ctx = this.canvas.getContext('2d');
        
        // Set canvas size
        this.canvas.width = 480;
        this.canvas.height = 640;
        
        // Game constants
        this.GRAVITY = 0.5;
        this.FLAP_STRENGTH = -8;
        this.PIPE_WIDTH = 70;
        this.PIPE_GAP = 160;
        this.PIPE_SPEED = 3;
        this.PIPE_SPAWN_RATE = 100; // frames between pipe spawns
        
        // Game state
        this.state = 'START'; // START, PLAYING, GAME_OVER
        this.score = 0;
        this.bestScore = parseInt(localStorage.getItem('flappyBest')) || 0;
        this.frameCount = 0;
        this.cameraShake = 0;
        
        // Game objects
        this.bird = null;
        this.pipes = [];
        this.particles = [];
        this.clouds = [];
        this.groundOffset = 0;
        
        // Initialize clouds for background
        this.initClouds();
        
        // UI elements
        this.startScreen = document.getElementById('start-screen');
        this.gameOverScreen = document.getElementById('game-over-screen');
        this.finalScoreEl = document.getElementById('final-score');
        this.bestScoreEl = document.getElementById('best-score');
        
        this.bindEvents();
        
        // Start game loop
        this.gameLoop();
    }
    
    initClouds() {
        for (let i = 0; i < 5; i++) {
            this.clouds.push({
                x: Math.random() * this.canvas.width,
                y: Math.random() * 200 + 20,
                width: Math.random() * 80 + 60,
                speed: Math.random() * 0.3 + 0.1
            });
        }
    }
    
    bindEvents() {
        // Keyboard events
        document.addEventListener('keydown', (e) => {
            if (e.code === 'Space') {
                e.preventDefault();
                this.handleInput();
            } else if (e.code === 'Escape') {
                e.preventDefault();
                this.togglePause();
            }
        });
        
        // Mouse/Touch events
        this.canvas.addEventListener('click', () => {
            this.handleInput();
        });
        
        // Prevent scrolling on mobile
        document.addEventListener('touchmove', (e) => {
            if (this.state === 'PLAYING' || this.state === 'START') {
                e.preventDefault();
            }
        }, { passive: false });
    }
    
    handleInput() {
        audioSystem.init();
        
        switch (this.state) {
            case 'START':
                this.startGame();
                break;
            case 'PLAYING':
                this.flap();
                break;
            case 'GAME_OVER':
                this.restart();
                break;
        }
    }
    
    startGame() {
        audioSystem.playSound('start');
        this.resetGame();
        this.state = 'PLAYING';
        this.startScreen.classList.add('hidden');
    }
    
    resetGame() {
        // Initialize bird
        this.bird = {
            x: 100,
            y: this.canvas.height / 2 - 50,
            width: 34,
            height: 24,
            velocity: 0,
            rotation: 0,
            flapFrame: 0,
            alive: true
        };
        
        // Reset game objects
        this.pipes = [];
        this.particles = [];
        this.score = 0;
        this.frameCount = 0;
        this.cameraShake = 0;
    }
    
    restart() {
        audioSystem.init();
        audioSystem.playSound('start');
        this.state = 'PLAYING';
        this.gameOverScreen.classList.add('hidden');
        this.resetGame();
    }
    
    flap() {
        if (!this.bird || !this.bird.alive) return;
        
        this.bird.velocity = this.FLAP_STRENGTH;
        this.bird.flapFrame = 10;
        audioSystem.playSound('flap');
        
        // Add flap particles
        for (let i = 0; i < 3; i++) {
            const particle = new Particle(
                this.bird.x - 5,
                this.bird.y + this.bird.height / 2,
                'score'
            );
            particle.vx *= 0.5;
            this.particles.push(particle);
        }
    }
    
    update() {
        if (this.state !== 'PLAYING') return;
        
        this.frameCount++;
        
        // Update bird
        this.updateBird();
        
        // Spawn pipes
        if (this.frameCount % this.PIPE_SPAWN_RATE === 0) {
            this.spawnPipe();
        }
        
        // Update pipes
        this.updatePipes();
        
        // Check collisions
        this.checkCollisions();
        
        // Update particles
        this.updateParticles();
        
        // Update clouds
        this.updateClouds();
        
        // Camera shake decay
        if (this.cameraShake > 0) {
            this.cameraShake *= 0.9;
            if (this.cameraShake < 0.5) this.cameraShake = 0;
        }
        
        // Ground scroll
        this.groundOffset = (this.groundOffset + this.PIPE_SPEED) % 48;
    }
    
    updateBird() {
        const bird = this.bird;
        
        // Physics
        bird.velocity += this.GRAVITY;
        bird.y += bird.velocity;
        
        // Rotation based on velocity
        bird.rotation = Math.min(Math.max(bird.velocity * 3, -30), 70);
        
        // Floor collision
        if (bird.y + bird.height > this.canvas.height - 80) {
            bird.y = this.canvas.height - 80 - bird.height;
            bird.alive = false;
            this.onGameOver();
            return;
        }
        
        // Ceiling collision
        if (bird.y < 0) {
            bird.y = 0;
            bird.velocity = 0;
        }
        
        // Flap animation frame
        if (bird.flapFrame > 0) bird.flapFrame--;
    }
    
    spawnPipe() {
        const minY = 100;
        const maxY = this.canvas.height - 80 - this.PIPE_GAP - 100;
        const topHeight = Math.random() * (maxY - minY) + minY;
        
        // Left pipe (top)
        this.pipes.push({
            x: this.canvas.width,
            y: 0,
            width: this.PIPE_WIDTH,
            height: topHeight,
            isTop: true,
            scored: false
        });
        
        // Right pipe (bottom)
        this.pipes.push({
            x: this.canvas.width,
            y: topHeight + this.PIPE_GAP,
            width: this.PIPE_WIDTH,
            height: this.canvas.height - 80 - topHeight - this.PIPE_GAP,
            isTop: false,
            scored: false
        });
    }
    
    updatePipes() {
        const bird = this.bird;
        
        for (let i = this.pipes.length - 1; i >= 0; i--) {
            const pipe = this.pipes[i];
            pipe.x -= this.PIPE_SPEED;
            
            // Remove off-screen pipes
            if (pipe.x + pipe.width < 0) {
                this.pipes.splice(i, 1);
                continue;
            }
            
            // Score check (only for top pipe)
            if (pipe.isTop && !pipe.scored && pipe.x + pipe.width < bird.x) {
                pipe.scored = true;
                this.score++;
                audioSystem.playSound('score');
                
                // Spawn score particles
                for (let j = 0; j < 10; j++) {
                    this.particles.push(new Particle(
                        bird.x,
                        bird.y,
                        'score'
                    ));
                }
            }
        }
    }
    
    updateParticles() {
        for (let i = this.particles.length - 1; i >= 0; i--) {
            const particle = this.particles[i];
            particle.update();
            if (particle.isDead()) {
                this.particles.splice(i, 1);
            }
        }
    }
    
    updateClouds() {
        this.clouds.forEach(cloud => {
            cloud.x -= cloud.speed;
            if (cloud.x + cloud.width < 0) {
                cloud.x = this.canvas.width + 50;
                cloud.y = Math.random() * 200 + 20;
            }
        });
    }
    
    checkCollisions() {
        const bird = this.bird;
        const padding = 4; // Forgiving hitbox
        
        for (const pipe of this.pipes) {
            if (
                bird.x + bird.width - padding > pipe.x &&
                bird.x + padding < pipe.x + pipe.width &&
                bird.y + bird.height - padding > pipe.y &&
                bird.y + padding < pipe.y + pipe.height
            ) {
                pipe.scored = true; // Prevent double scoring
                bird.alive = false;
                this.onGameOver();
                return;
            }
        }
    }
    
    onGameOver() {
        this.cameraShake = 10;
        audioSystem.playSound('hit');
        
        // Spawn hit particles
        for (let i = 0; i < 20; i++) {
            this.particles.push(new Particle(
                this.bird.x + this.bird.width / 2,
                this.bird.y + this.bird.height / 2,
                'hit'
            ));
        }
        
        // Update best score
        if (this.score > this.bestScore) {
            this.bestScore = this.score;
            localStorage.setItem('flappyBest', this.bestScore);
        }
        
        audioSystem.playSound('die');
        
        // Show game over screen after delay
        setTimeout(() => {
            this.state = 'GAME_OVER';
            this.finalScoreEl.textContent = this.score;
            this.bestScoreEl.textContent = this.bestScore;
            this.gameOverScreen.classList.remove('hidden');
        }, 500);
    }
    
    togglePause() {
        const pauseScreen = document.getElementById('pause-screen');
        if (this.state === 'PLAYING') {
            this.state = 'PAUSED';
            pauseScreen.classList.remove('hidden');
        } else if (this.state === 'PAUSED') {
            this.state = 'PLAYING';
            pauseScreen.classList.add('hidden');
        }
    }
    
    draw() {
        // Apply camera shake
        let shakeX = 0, shakeY = 0;
        if (this.cameraShake > 0) {
            shakeX = (Math.random() - 0.5) * this.cameraShake;
            shakeY = (Math.random() - 0.5) * this.cameraShake;
        }
        
        this.ctx.save();
        this.ctx.translate(shakeX, shakeY);
        
        // Clear canvas
        this.drawBackground();
        
        // Draw clouds
        this.drawClouds();
        
        // Draw pipes
        this.drawPipes();
        
        // Draw particles
        this.particles.forEach(particle => particle.draw(this.ctx));
        
        // Draw bird
        if (this.bird && this.state !== 'START') {
            this.drawBird();
        }
        
        // Draw ground
        this.drawGround();
        
        // Draw score during gameplay
        if (this.state === 'PLAYING') {
            this.drawScore();
        }
        
        this.ctx.restore();
    }
    
    drawBackground() {
        // Sky gradient - pixel style solid colors
        this.ctx.fillStyle = '#70c5ce';
        this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    }
    
    drawClouds() {
        this.ctx.fillStyle = 'rgba(255, 255, 255, 0.6)';
        
        this.clouds.forEach(cloud => {
            const x = Math.floor(cloud.x);
            const y = Math.floor(cloud.y);
            const w = Math.floor(cloud.width);
            
            // Draw cloud as pixel art blocks
            for (let i = 0; i < w; i += 8) {
                for (let j = 0; j < 24; j += 8) {
                    if (Math.sin(i * 0.1 + j * 0.1) > 0 || i === 0 || i === w - 8 || j === 0 || j === 16) {
                        this.ctx.fillRect(x + i, y + j, 8, 8);
                    }
                }
            }
        });
    }
    
    drawPipes() {
        this.pipes.forEach(pipe => {
            const x = Math.floor(pipe.x);
            const y = Math.floor(pipe.y);
            const width = pipe.width;
            const height = pipe.height;
            
            // Pipe body - pixelated green
            this.ctx.fillStyle = '#74c753';
            this.ctx.fillRect(x, y, width, height);
            
            // Pipe border
            this.ctx.strokeStyle = '#2d5016';
            this.ctx.lineWidth = 4;
            this.ctx.strokeRect(x, y, width, height);
            
            // Cap on pipe end
            if (pipe.isTop) {
                // Bottom cap of top pipe
                const capY = y + height - 28;
                this.ctx.fillStyle = '#74c753';
                this.ctx.fillRect(x - 4, capY, width + 8, 28);
                this.ctx.strokeStyle = '#2d5016';
                this.ctx.strokeRect(x - 4, capY, width + 8, 28);
                
                // Highlight
                this.ctx.fillStyle = 'rgba(255, 255, 255, 0.3)';
                this.ctx.fillRect(x + 10, y, 8, height - 28);
            } else {
                // Top cap of bottom pipe
                const capY = y;
                this.ctx.fillStyle = '#74c753';
                this.ctx.fillRect(x - 4, capY, width + 8, 28);
                this.ctx.strokeStyle = '#2d5016';
                this.ctx.strokeRect(x - 4, capY, width + 8, 28);
                
                // Highlight
                this.ctx.fillStyle = 'rgba(255, 255, 255, 0.3)';
                this.ctx.fillRect(x + 10, y + 28, 8, height - 28);
            }
        });
    }
    
    drawBird() {
        const bird = this.bird;
        const x = Math.floor(bird.x);
        const y = Math.floor(bird.y);
        
        this.ctx.save();
        this.ctx.translate(x + bird.width / 2, y + bird.height / 2);
        this.ctx.rotate((bird.rotation * Math.PI) / 180);
        
        // Body - pixelated yellow
        const w = bird.width;
        const h = bird.height;
        
        // Main body (yellow)
        this.ctx.fillStyle = '#f4d35e';
        this.fillRectPixelated(0, -h/2, w, h);
        
        // Wing animation
        let wingOffset = 0;
        if (bird.flapFrame > 0) {
            wingOffset = -6; // Wing up when flapping
        } else {
            wingOffset = Math.sin(this.frameCount * 0.2) * 2; // Idle flutter
        }
        
        // Wing (white with outline)
        this.ctx.fillStyle = '#ffffff';
        this.fillRectPixelated(-4, -8 + wingOffset, 16, 12);
        this.ctx.strokeStyle = '#333';
        this.ctx.lineWidth = 2;
        this.ctx.strokeRect(-4, -8 + wingOffset, 16, 12);
        
        // Eye (white)
        this.ctx.fillStyle = '#ffffff';
        this.fillRectPixelated(12, -10, 8, 8);
        
        // Pupil (black) - looking forward
        this.ctx.fillStyle = '#000000';
        this.fillRectPixelated(16, -8, 4, 4);
        
        // Beak (orange)
        this.ctx.fillStyle = '#f77a2d';
        this.fillRectPixelated(w/2 + 4, -4, 10, 8);
        
        // Mouth line
        this.ctx.strokeStyle = '#cc5e1c';
        this.ctx.lineWidth = 2;
        this.ctx.beginPath();
        this.ctx.moveTo(w/2 + 4, 0);
        this.ctx.lineTo(w/2 + 14, 0);
        this.ctx.stroke();
        
        this.ctx.restore();
    }
    
    fillRectPixelated(x, y, width, height) {
        this.ctx.fillRect(Math.floor(x), Math.floor(y), Math.ceil(width), Math.ceil(height));
    }
    
    drawGround() {
        const groundY = this.canvas.height - 80;
        
        // Ground base
        this.ctx.fillStyle = '#ded895';
        this.ctx.fillRect(0, groundY, this.canvas.width, 80);
        
        // Top border
        this.ctx.strokeStyle = '#2d5016';
        this.ctx.lineWidth = 4;
        this.ctx.beginPath();
        this.ctx.moveTo(0, groundY);
        this.ctx.lineTo(this.canvas.width, groundY);
        this.ctx.stroke();
        
        // Ground pattern - scrolling grass and dirt lines
        this.ctx.fillStyle = '#c9b458';
        for (let x = -this.groundOffset; x < this.canvas.width + 48; x += 48) {
            // Grass tufts
            this.fillRectPixelated(x, groundY, 32, 12);
            
            // Dirt details
            this.fillRectPixelated(x + 16, groundY + 20, 24, 4);
            this.fillRectPixelated(x + 8, groundY + 40, 16, 4);
            this.fillRectPixelated(x + 24, groundY + 60, 20, 4);
        }
    }
    
    drawScore() {
        const scoreText = this.score.toString();
        
        // Shadow for readability
        this.ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
        this.ctx.font = 'bold 64px Courier New';
        this.ctx.textAlign = 'center';
        this.ctx.fillText(scoreText, this.canvas.width / 2 + 3, 93);
        
        // White text with black outline
        this.ctx.strokeStyle = '#000';
        this.ctx.lineWidth = 8;
        this.ctx.strokeText(scoreText, this.canvas.width / 2, 90);
        
        this.ctx.fillStyle = '#ffffff';
        this.ctx.fillText(scoreText, this.canvas.width / 2, 90);
    }
    
    gameLoop() {
        this.update();
        this.draw();
        requestAnimationFrame(() => this.gameLoop());
    }
}

// Initialize game when page loads
window.addEventListener('load', () => {
    new Game();
});
