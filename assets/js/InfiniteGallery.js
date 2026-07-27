
(() => {
    "use strict";

    /* =========================================================
       CONFIGURATION
    ========================================================= */

    const CONFIG = {
        density: 5,

        imageWidth: 150,
        imageHeight: 150,

        rounded: 3,

        dragSpeed: 1,
        driftAmount: 20,

        // Higher = faster stopping
        friction: 10,

        backgroundColor: "#000000",

        images: [
            {
                src: "https://imagedelivery.net/IEUjvl3YUlxY-MrTpOAWDQ/612d1402-0ad9-4135-3bbc-a30a6a252b00/w=800",
                alt: "Gallery image 1"
            },
            {
                src: "https://imagedelivery.net/IEUjvl3YUlxY-MrTpOAWDQ/6d2ad64a-102d-4eab-0efe-31479e34b500/w=800",
                alt: "Gallery image 2"
            },
            {
                src: "https://imagedelivery.net/IEUjvl3YUlxY-MrTpOAWDQ/be854dd1-37aa-4fc7-f569-fdb948109300/w=800",
                alt: "Gallery image 3"
            },
            {
                src: "https://imagedelivery.net/IEUjvl3YUlxY-MrTpOAWDQ/51984031-9176-484b-f5e0-4af9a8e9ed00/w=800",
                alt: "Gallery image 4"
            },
            {
                src: "https://imagedelivery.net/IEUjvl3YUlxY-MrTpOAWDQ/34ce1842-4b7a-4d52-0302-38582c341700/w=800",
                alt: "Gallery image 5"
            },
            {
                src: "https://imagedelivery.net/IEUjvl3YUlxY-MrTpOAWDQ/88369c6d-00cc-4ac9-74ca-0f0965e06300/w=800",
                alt: "Gallery image 6"
            },
            {
                src: "https://imagedelivery.net/IEUjvl3YUlxY-MrTpOAWDQ/aeaa0756-9647-4f6c-d900-204bd25e4a00/w=800",
                alt: "Gallery image 7"
            },
            {
                src: "https://imagedelivery.net/IEUjvl3YUlxY-MrTpOAWDQ/316d1761-fd79-4ca9-b8d4-f2bb20521a00/w=800",
                alt: "Gallery image 8"
            }
        ]
    };


    /* =========================================================
       ELEMENTS
    ========================================================= */

    const container = document.getElementById("infiniteGallery");
    const scene = document.getElementById("galleryScene");

    if (!container || !scene) {
        console.error(
            "Infinite Gallery: #infiniteGallery or #galleryScene not found."
        );
        return;
    }

    container.style.backgroundColor = CONFIG.backgroundColor;


    /* =========================================================
       CONSTANTS
    ========================================================= */

    const PX_PER_UNIT = 6;

    const CELL_SIZE = 110;

    const MAX_RANGE = 20;

    const SCALE_MIN = 0.45;
    const SCALE_MAX = 1.6;


    /* =========================================================
       SAFE CONFIG
    ========================================================= */

    const density = Math.max(
        1,
        Math.min(15, Math.floor(CONFIG.density))
    );

    const imageWidth = Math.max(
        8,
        Math.min(4000, CONFIG.imageWidth)
    );

    const imageHeight = Math.max(
        8,
        Math.min(4000, CONFIG.imageHeight)
    );

    const rounded = Math.max(
        0,
        Math.min(20, CONFIG.rounded)
    );

    const dragSpeed = Math.max(
        0.1,
        Math.min(5, CONFIG.dragSpeed)
    );

    const driftAmount = Math.max(
        0,
        Math.min(20, CONFIG.driftAmount)
    );

    const friction =
        1 -
        (
            Math.max(
                1,
                Math.min(20, CONFIG.friction)
            ) / 20
        ) *
            0.3;


    /* =========================================================
       HELPERS
    ========================================================= */

    function lerp(a, b, t) {
        return a + (b - a) * t;
    }


    /*
     * Deterministic integer hash.
     */
    function hash3(cx, cy, cz, salt) {
        let h = (cx | 0) * 0x8da6b343;

        h ^= Math.imul(cy | 0, 0xd8163841);
        h ^= Math.imul(cz | 0, 0xcb1ab31f);

        h ^= salt | 0;

        h ^= h >>> 16;

        h = Math.imul(h, 0x7feb352d);

        h ^= h >>> 15;

        h = Math.imul(h, 0x846ca68b);

        h ^= h >>> 16;

        return h >>> 0;
    }


    /*
     * Deterministic random generator.
     */
    function mulberry32(seed) {
        let a = seed >>> 0;

        return function () {
            a = (a + 0x6d2b79f5) >>> 0;

            let t = a;

            t = Math.imul(
                t ^ (t >>> 15),
                t | 1
            );

            t ^=
                t +
                Math.imul(
                    t ^ (t >>> 7),
                    t | 61
                );

            return (
                ((t ^ (t >>> 14)) >>> 0) /
                4294967296
            );
        };
    }


    /* =========================================================
       CAMERA
    ========================================================= */

    let targetX = 0;
    let targetY = 0;

    let cameraX = 0;
    let cameraY = 0;

    let velocityX = 0;
    let velocityY = 0;


    /* =========================================================
       ZOOM
    ========================================================= */

    let targetLogZoom = 0;
    let logZoom = 0;

    let zoomVelocity = 0;


    /* =========================================================
       MOUSE DRIFT
    ========================================================= */

    let driftTargetX = 0;
    let driftTargetY = 0;

    let driftX = 0;
    let driftY = 0;


    /* =========================================================
       VIEWPORT
    ========================================================= */

    let containerWidth =
        container.clientWidth || window.innerWidth;

    let containerHeight =
        container.clientHeight || window.innerHeight;


    const resizeObserver = new ResizeObserver(() => {
        containerWidth =
            container.clientWidth || containerWidth;

        containerHeight =
            container.clientHeight || containerHeight;
    });

    resizeObserver.observe(container);


    /* =========================================================
       CELL SETTINGS
    ========================================================= */

    const subN = Math.max(
        1,
        Math.ceil(Math.sqrt(density))
    );

    const subSize = CELL_SIZE / subN;

    const SUBCELL_INNER_PAD = 0.1;

    const effectivePerCell = Math.min(
        density,
        subN * subN
    );


    /* =========================================================
       TILE GENERATION
    ========================================================= */

    function generateCell(gx, gy, octave) {
        const seed = hash3(
            gx,
            gy,
            octave | 0,
            0x9e3779b1
        );

        const random = mulberry32(seed);

        const totalSubs = subN * subN;

        const subs = [];

        for (let i = 0; i < totalSubs; i++) {
            subs.push(i);
        }


        /*
         * Shuffle
         */
        for (let i = totalSubs - 1; i > 0; i--) {
            const j = Math.floor(
                random() * (i + 1)
            );

            const temp = subs[i];

            subs[i] = subs[j];
            subs[j] = temp;
        }


        const tiles = [];

        const count = Math.min(
            effectivePerCell,
            totalSubs
        );


        const padding =
            subSize * SUBCELL_INNER_PAD;

        const innerRange = Math.max(
            0,
            subSize - padding * 2
        );


        const cellX = gx * CELL_SIZE;
        const cellY = gy * CELL_SIZE;


        const worldWidth =
            imageWidth / PX_PER_UNIT;

        const worldHeight =
            imageHeight / PX_PER_UNIT;


        for (let slot = 0; slot < count; slot++) {

            const subIndex = subs[slot];

            const sx =
                subIndex % subN;

            const sy =
                Math.floor(subIndex / subN);


            const wx =
                cellX +
                sx * subSize +
                padding +
                random() * innerRange;


            const wy =
                cellY +
                sy * subSize +
                padding +
                random() * innerRange;


            const bakedScale =
                SCALE_MIN +
                random() *
                    (SCALE_MAX - SCALE_MIN);


            const imageIndex =
                Math.floor(
                    random() *
                        CONFIG.images.length
                ) %
                CONFIG.images.length;


            tiles.push({
                wx,
                wy,

                cx: gx,
                cy: gy,

                slot,
                octave,

                imageIndex,

                width: worldWidth,
                height: worldHeight,

                rotation: 0,

                bakedScale
            });
        }


        return tiles;
    }


    /* =========================================================
       TILE POOLS
    ========================================================= */

    const layerPools = new Map();


    function getPool(octave) {
        if (!layerPools.has(octave)) {
            layerPools.set(octave, {
                tiles: new Map(),
                images: new Map()
            });
        }

        return layerPools.get(octave);
    }


    function disposeLayer(octave) {

        const pool =
            layerPools.get(octave);

        if (!pool) {
            return;
        }


        pool.tiles.forEach((element) => {

            if (
                element &&
                element.parentNode === scene
            ) {
                scene.removeChild(element);
            }

        });


        pool.tiles.clear();
        pool.images.clear();

        layerPools.delete(octave);
    }


    function removeTile(octave, key) {

        const pool =
            layerPools.get(octave);

        if (!pool) {
            return;
        }


        const element =
            pool.tiles.get(key);


        if (
            element &&
            element.parentNode === scene
        ) {
            scene.removeChild(element);
        }


        pool.tiles.delete(key);
        pool.images.delete(key);
    }


    /* =========================================================
       CREATE DOM TILE
    ========================================================= */

    function ensureTile(tile) {

        const pool =
            getPool(tile.octave);


        const key =
            `${tile.cx},${tile.cy},${tile.slot}`;


        let element =
            pool.tiles.get(key);


        if (!element) {

            element =
                document.createElement("div");


            element.className =
                "infinity-tile";


            element.dataset.tileKey =
                key;


            const image =
                document.createElement("img");


            const imageData =
                CONFIG.images[tile.imageIndex];


            image.src =
                imageData?.src || "";


            image.alt =
                imageData?.alt || "";


            image.draggable = false;


            element.appendChild(image);

            scene.appendChild(element);


            pool.tiles.set(
                key,
                element
            );


            pool.images.set(
                key,
                image
            );
        }


        return element;
    }


    /* =========================================================
       RENDER OCTAVE
    ========================================================= */

    function projectLayer(
        octave,
        layerScale,
        layerAlpha,
        layerZBase,
        cx,
        cy
    ) {

        const pool =
            getPool(octave);


        const cameraCellX =
            Math.floor(
                cx / CELL_SIZE
            );


        const cameraCellY =
            Math.floor(
                cy / CELL_SIZE
            );


        /*
         * Calculate viewport world range.
         */

        const worldHalfX =
            containerWidth /
            2 /
            (
                PX_PER_UNIT *
                layerScale
            );


        const worldHalfY =
            containerHeight /
            2 /
            (
                PX_PER_UNIT *
                layerScale
            );


        const rangeX =
            Math.min(
                MAX_RANGE,

                Math.ceil(
                    worldHalfX /
                        CELL_SIZE
                ) + 1
            );


        const rangeY =
            Math.min(
                MAX_RANGE,

                Math.ceil(
                    worldHalfY /
                        CELL_SIZE
                ) + 1
            );


        const visibleKeys =
            new Set();


        const tilesThisFrame = [];


        for (
            let dy = -rangeY;
            dy <= rangeY;
            dy++
        ) {

            for (
                let dx = -rangeX;
                dx <= rangeX;
                dx++
            ) {

                const tiles =
                    generateCell(
                        cameraCellX + dx,
                        cameraCellY + dy,
                        octave
                    );


                for (
                    let i = 0;
                    i < tiles.length;
                    i++
                ) {

                    tilesThisFrame.push(
                        tiles[i]
                    );

                }

            }

        }


        const order = [];


        for (
            let i = 0;
            i < tilesThisFrame.length;
            i++
        ) {

            const tile =
                tilesThisFrame[i];


            const key =
                `${tile.cx},${tile.cy},${tile.slot}`;


            visibleKeys.add(key);


            const dxPixels =
                (
                    tile.wx -
                    cx
                ) *
                layerScale *
                PX_PER_UNIT;


            const dyPixels =
                (
                    tile.wy -
                    cy
                ) *
                layerScale *
                PX_PER_UNIT;


            const finalScale =
                tile.bakedScale *
                layerScale;


            const element =
                ensureTile(tile);


            const image =
                pool.images.get(key);


            const widthPixels =
                tile.width *
                PX_PER_UNIT;


            const heightPixels =
                tile.height *
                PX_PER_UNIT;


            element.style.width =
                `${widthPixels}px`;


            element.style.height =
                `${heightPixels}px`;


            element.style.opacity =
                String(layerAlpha);


            element.style.transform = `
                translate3d(
                    ${dxPixels}px,
                    ${dyPixels}px,
                    0
                )
                scale(${finalScale})
                rotate(${tile.rotation}deg)
                translate(
                    ${-widthPixels / 2}px,
                    ${-heightPixels / 2}px
                )
            `;


            if (image) {

                const radius =
                    (
                        rounded /
                        20
                    ) *
                    (
                        Math.min(
                            widthPixels,
                            heightPixels
                        ) /
                        2
                    );


                image.style.borderRadius =
                    `${radius}px`;
            }


            order.push({
                key,
                scale: tile.bakedScale
            });

        }


        /*
         * Remove tiles outside viewport.
         */

        for (
            const key
            of Array.from(
                pool.tiles.keys()
            )
        ) {

            if (
                !visibleKeys.has(key)
            ) {

                removeTile(
                    octave,
                    key
                );

            }

        }


        /*
         * Depth sorting.
         */

        order.sort(
            (a, b) =>
                a.scale -
                b.scale
        );


        for (
            let i = 0;
            i < order.length;
            i++
        ) {

            const element =
                pool.tiles.get(
                    order[i].key
                );


            if (element) {

                element.style.zIndex =
                    String(
                        layerZBase +
                        i
                    );

            }

        }

    }


    /* =========================================================
       OCTAVE ZOOM RENDERER
    ========================================================= */

    let lastOctaves =
        new Set();


    function project() {

        const cx =
            cameraX;

        const cy =
            cameraY;


        const octave =
            Math.floor(
                logZoom
            );


        const fraction =
            logZoom -
            octave;


        const currentScale =
            Math.pow(
                2,
                fraction
            );


        const nextScale =
            Math.pow(
                2,
                fraction - 1
            );


        const currentAlpha =
            1 - fraction;


        const nextAlpha =
            fraction;


        /*
         * Current layer.
         */

        projectLayer(
            octave,
            currentScale,
            currentAlpha,
            0,
            cx,
            cy
        );


        /*
         * Next infinite layer.
         */

        projectLayer(
            octave + 1,
            nextScale,
            nextAlpha,
            100000,
            cx,
            cy
        );


        const currentOctaves =
            new Set([
                octave,
                octave + 1
            ]);


        for (
            const oldOctave
            of lastOctaves
        ) {

            if (
                !currentOctaves.has(
                    oldOctave
                )
            ) {

                disposeLayer(
                    oldOctave
                );

            }

        }


        for (
            const existingOctave
            of Array.from(
                layerPools.keys()
            )
        ) {

            if (
                !currentOctaves.has(
                    existingOctave
                )
            ) {

                disposeLayer(
                    existingOctave
                );

            }

        }


        lastOctaves =
            currentOctaves;

    }


    /* =========================================================
       POINTER / DRAG
    ========================================================= */

    let dragging = false;

    let activePointer = null;

    let lastPointerX = 0;
    let lastPointerY = 0;

    let lastPointerTime = 0;


    function pointerDown(event) {

        if (
            event.pointerType === "mouse" &&
            event.button !== 0
        ) {
            return;
        }


        dragging = true;

        activePointer =
            event.pointerId;


        lastPointerX =
            event.clientX;

        lastPointerY =
            event.clientY;

        lastPointerTime =
            event.timeStamp;


        container.classList.add(
            "dragging"
        );


        try {

            container.setPointerCapture(
                event.pointerId
            );

        } catch (error) {
            // Ignore unsupported browsers.
        }

    }


    function pointerMove(event) {

        const rect =
            container.getBoundingClientRect();


        /*
         * Mouse parallax
         */

        const normalizedX =
            (
                (
                    event.clientX -
                    rect.left
                ) /
                rect.width
            ) *
                2 -
            1;


        const normalizedY =
            (
                (
                    event.clientY -
                    rect.top
                ) /
                rect.height
            ) *
                2 -
            1;


        driftTargetX =
            Math.max(
                -1,
                Math.min(
                    1,
                    normalizedX
                )
            );


        driftTargetY =
            Math.max(
                -1,
                Math.min(
                    1,
                    normalizedY
                )
            );


        if (
            !dragging ||
            event.pointerId !==
                activePointer
        ) {
            return;
        }


        const deltaX =
            event.clientX -
            lastPointerX;


        const deltaY =
            event.clientY -
            lastPointerY;


        /*
         * Current visual zoom scale.
         */

        const fraction =
            logZoom -
            Math.floor(
                logZoom
            );


        const effectiveScale =
            (
                1 -
                fraction
            ) *
                Math.pow(
                    2,
                    fraction
                ) +
            fraction *
                Math.pow(
                    2,
                    fraction - 1
                );


        const worldDeltaX =
            (
                -deltaX /
                (
                    PX_PER_UNIT *
                    effectiveScale
                )
            ) *
            dragSpeed;


        const worldDeltaY =
            (
                -deltaY /
                (
                    PX_PER_UNIT *
                    effectiveScale
                )
            ) *
            dragSpeed;


        targetX +=
            worldDeltaX;


        targetY +=
            worldDeltaY;


        const deltaTime =
            Math.max(
                1,
                event.timeStamp -
                    lastPointerTime
            );


        const velocityMultiplier =
            16 /
            deltaTime;


        velocityX =
            worldDeltaX *
            velocityMultiplier;


        velocityY =
            worldDeltaY *
            velocityMultiplier;


        lastPointerX =
            event.clientX;


        lastPointerY =
            event.clientY;


        lastPointerTime =
            event.timeStamp;

    }


    function pointerUp(event) {

        if (
            !dragging ||
            event.pointerId !==
                activePointer
        ) {
            return;
        }


        dragging = false;

        activePointer = null;


        container.classList.remove(
            "dragging"
        );


        try {

            container.releasePointerCapture(
                event.pointerId
            );

        } catch (error) {
            // Ignore.
        }

    }


    /* =========================================================
       WHEEL ZOOM
    ========================================================= */

    function wheelZoom(event) {

        event.preventDefault();


        let delta =
            event.deltaY;


        if (
            event.deltaMode === 1
        ) {

            delta *= 16;

        } else if (
            event.deltaMode === 2
        ) {

            delta *= 400;

        }


        const zoomStep =
            -delta *
            0.0015 *
            dragSpeed;


        zoomVelocity +=
            zoomStep;

    }


    /* =========================================================
       POINTER LEAVE
    ========================================================= */

    function pointerLeave() {

        driftTargetX = 0;
        driftTargetY = 0;

    }


    /* =========================================================
       EVENTS
    ========================================================= */

    container.addEventListener(
        "pointerdown",
        pointerDown
    );


    container.addEventListener(
        "pointermove",
        pointerMove
    );


    container.addEventListener(
        "pointerup",
        pointerUp
    );


    container.addEventListener(
        "pointercancel",
        pointerUp
    );


    container.addEventListener(
        "pointerleave",
        pointerLeave
    );


    container.addEventListener(
        "wheel",
        wheelZoom,
        {
            passive: false
        }
    );


    /* =========================================================
       ANIMATION LOOP
    ========================================================= */

    function animate() {

        /*
         * Drag inertia.
         */

        targetX +=
            velocityX;

        targetY +=
            velocityY;


        velocityX *=
            friction;

        velocityY *=
            friction;


        /*
         * Zoom inertia.
         */

        if (
            Math.abs(
                zoomVelocity
            ) > 0.000001
        ) {

            targetLogZoom +=
                zoomVelocity;


            zoomVelocity *=
                friction;

        }


        /*
         * Smooth mouse drift.
         */

        driftX =
            lerp(
                driftX,
                driftTargetX *
                    driftAmount,
                0.08
            );


        driftY =
            lerp(
                driftY,
                driftTargetY *
                    driftAmount,
                0.08
            );


        /*
         * Smooth camera.
         */

        cameraX =
            lerp(
                cameraX,
                targetX +
                    driftX,
                0.18
            );


        cameraY =
            lerp(
                cameraY,
                targetY +
                    driftY,
                0.18
            );


        /*
         * Smooth zoom.
         */

        logZoom =
            lerp(
                logZoom,
                targetLogZoom,
                0.18
            );


        project();


        requestAnimationFrame(
            animate
        );

    }


    /* =========================================================
       START
    ========================================================= */

    project();

    requestAnimationFrame(
        animate
    );

})();