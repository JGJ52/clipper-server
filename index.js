const express = require('express');
const path = require('path');
const fs = require('fs');
const { WebSocketServer } = require('ws');
const http = require('http');
const multer = require('multer');
const crypto = require('crypto');
const { exec } = require('child_process');

require('dotenv').config();

const app = express();
const server = http.createServer(app);
const wss = new WebSocketServer({ server });

const upload = multer({ storage: multer.memoryStorage() });

app.use((req, res, next) => {
    console.log('INCOMING:', req.method, req.url);
    next();
});

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'ejs'));

const clips = JSON.parse(fs.readFileSync(path.join(__dirname, 'clips.json'), 'utf8'));

app.get('/', (req, res) => {
    res.render('home', { clips });
});

app.get('/clip/:clip', (req, res) => {
    const clip = clips.find(c => c.uuid === req.params.clip);

    if (!clip) {
        return res.status(404).send('Clip not found');
    }

    res.set('Content-Type', clip.mimetype);
    res.sendFile(path.join(__dirname, 'uploads', `${clip.uuid}`));
});

app.post('/upload', upload.single('file'), (req, res) => {
    //worst auth hehe
    console.log("a")
    if (req.headers.authorization === `${process.env.AUTH_TOKEN}`) {
        const tempDir = path.join(__dirname, 'temp');
        if (!fs.existsSync(tempDir)) fs.mkdirSync(tempDir, { recursive: true });

        const uploadDir = path.join(__dirname, 'uploads');
        if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });

        const uuid = crypto.randomUUID();
        fs.writeFileSync(path.join(__dirname, 'temp', `${uuid}`), req.file.buffer);

        clips.push({
            uuid,
            mimetype: req.file.mimetype
        });
        fs.writeFileSync(path.join(__dirname, `clips.json`), JSON.stringify(clips, null, 2));

        res.status(200).send(uuid);

        exec(`${process.env.BLUR_PATH} -i temp/${uuid}.mp4 -o uploads/${uuid} -c ${process.env.BLUR_CONFIG_PATH}`);
    } else res.status(401).send('Not Found');
});

server.listen(8527);