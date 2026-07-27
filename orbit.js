import * as THREE from "three";

import {
    OrbitControls
} from "three/addons/controls/OrbitControls.js";


/* =====================================================
   ELEMENTS
===================================================== */

const section =
    document.querySelector(
        "#orbitSection"
    );


const canvas =
    document.querySelector(
        "#orbitCanvas"
    );


if (!section || !canvas) {

    throw new Error(
        "3D Orbit elements not found."
    );

}


/* =====================================================
   GSAP
===================================================== */

gsap.registerPlugin(
    ScrollTrigger
);


/* =====================================================
   CONFIG
===================================================== */

const CONFIG = {

    radius: 7.5,

    turns: 2,

    verticalRange: 16,

    cardWidth: 4.4,

    cardHeight: 5.8,

    hoverScale: 1.16,

    cameraZ: 18,

    scrollDistance: 5000,

    scrollTravel: 1.15,

    mouseParallax: 0.65,

    orbitControls: false

};


/* =====================================================
   IMAGES
===================================================== */

const imageSources = [

    "images/orbit/orbit-01.jpg",
    "images/orbit/orbit-02.jpg",
    "images/orbit/orbit-03.jpg",
    "images/orbit/orbit-04.jpg",
    "images/orbit/orbit-05.jpg",
    "images/orbit/orbit-06.jpg",
    "images/orbit/orbit-07.jpg",
    "images/orbit/orbit-08.jpg",
    "images/orbit/orbit-09.jpg"

];


/* =====================================================
   RENDERER
===================================================== */

const renderer =
    new THREE.WebGLRenderer({

        canvas,

        antialias: true,

        alpha: true

    });


renderer.setPixelRatio(

    Math.min(
        window.devicePixelRatio,
        2
    )

);


renderer.setSize(

    window.innerWidth,
    window.innerHeight

);


renderer.setClearColor(
    0x000000,
    0
);


/* =====================================================
   SCENE
===================================================== */

const scene =
    new THREE.Scene();


/* =====================================================
   CAMERA
===================================================== */

const camera =
    new THREE.PerspectiveCamera(

        52,

        window.innerWidth /
        window.innerHeight,

        0.1,

        100

    );


camera.position.set(

    0,
    0,
    CONFIG.cameraZ

);


camera.lookAt(
    0,
    0,
    0
);


/* =====================================================
   OPTIONAL ORBIT CONTROLS

   false = website animation control
   true  = manually rotate camera
===================================================== */

let controls = null;


if (
    CONFIG.orbitControls
) {

    controls =
        new OrbitControls(
            camera,
            renderer.domElement
        );


    controls.enableDamping = true;

    controls.dampingFactor = 0.06;

    controls.enablePan = false;

    controls.minDistance = 12;

    controls.maxDistance = 30;

}


/* =====================================================
   ROOT GROUP
===================================================== */

const gallery =
    new THREE.Group();


scene.add(
    gallery
);


/* =====================================================
   TEXTURE LOADER
===================================================== */

const textureLoader =
    new THREE.TextureLoader();


/* =====================================================
   CARD MATERIAL
===================================================== */

function createTextureMaterial(
    imagePath
) {

    const texture =
        textureLoader.load(
            imagePath
        );


    texture.colorSpace =
        THREE.SRGBColorSpace;


    texture.minFilter =
        THREE.LinearFilter;


    texture.magFilter =
        THREE.LinearFilter;


    const material =
        new THREE.MeshBasicMaterial({

            map: texture,

            side: THREE.DoubleSide,

            transparent: true

        });


    return material;

}


/* =====================================================
   CARD GEOMETRY
===================================================== */

const geometry =
    new THREE.PlaneGeometry(

        CONFIG.cardWidth,

        CONFIG.cardHeight,

        1,

        1

    );


/* =====================================================
   CARDS
===================================================== */

const cards = [];


imageSources.forEach(
    (
        imagePath,
        index
    ) => {

        const material =
            createTextureMaterial(
                imagePath
            );


        const card =
            new THREE.Mesh(

                geometry.clone(),

                material

            );


        card.userData = {

            index,

            currentScale: 1,

            targetScale: 1

        };


        gallery.add(
            card
        );


        cards.push(
            card
        );

    }
);


/* =====================================================
   SCROLL STATE
===================================================== */

const scrollState = {

    progress: 0

};


/* =====================================================
   SCROLL ANIMATION
===================================================== */

gsap.to(

    scrollState,

    {

        progress: 1,

        ease: "none",

        scrollTrigger: {

            trigger: section,

            start: "top top",

            end:
                `+=${CONFIG.scrollDistance}`,

            scrub: 0.65,

            pin: true,

            anticipatePin: 1,

            invalidateOnRefresh: true

        }

    }

);


/* =====================================================
   TEXT ANIMATION
===================================================== */

const textTimeline =
    gsap.timeline({

        scrollTrigger: {

            trigger: section,

            start: "top top",

            end:
                `+=${CONFIG.scrollDistance}`,

            scrub: true

        }

    });


textTimeline

    .to(
        ".orbit-content h2",
        {
            scale: 0.72,
            opacity: 0.35
        },
        0
    )

    .to(
        ".orbit-description",
        {
            opacity: 0
        },
        0
    )

    .to(
        ".scroll-indicator",
        {
            opacity: 0
        },
        0
    );


/* =====================================================
   RAYCASTER
===================================================== */

const raycaster =
    new THREE.Raycaster();


const pointer =
    new THREE.Vector2(
        5,
        5
    );


let pointerInside =
    false;


/* =====================================================
   POINTER MOVE
===================================================== */

section.addEventListener(

    "pointermove",

    (event) => {

        const rect =
            canvas.getBoundingClientRect();


        pointer.x =

            (
                (
                    event.clientX -
                    rect.left
                )
                /
                rect.width
            )
            *
            2
            -
            1;


        pointer.y =

            -
            (
                (
                    event.clientY -
                    rect.top
                )
                /
                rect.height
            )
            *
            2
            +
            1;


        pointerInside = true;

    }

);


section.addEventListener(

    "pointerleave",

    () => {

        pointerInside = false;

        pointer.set(
            5,
            5
        );

    }

);


/* =====================================================
   MOUSE PARALLAX
===================================================== */

let cameraTargetX = 0;

let cameraTargetY = 0;


section.addEventListener(

    "pointermove",

    (event) => {

        const x =

            (
                event.clientX /
                window.innerWidth
            )
            *
            2
            -
            1;


        const y =

            (
                event.clientY /
                window.innerHeight
            )
            *
            2
            -
            1;


        cameraTargetX =

            x *
            CONFIG.mouseParallax;


        cameraTargetY =

            -y *
            CONFIG.mouseParallax;

    }

);


section.addEventListener(

    "pointerleave",

    () => {

        cameraTargetX = 0;

        cameraTargetY = 0;

    }

);


/* =====================================================
   ORBIT POSITION
===================================================== */

function updateOrbit() {

    const count =
        cards.length;


    const scrollOffset =

        scrollState.progress *
        CONFIG.scrollTravel;


    cards.forEach(
        (
            card,
            index
        ) => {

            /*
             * Normalized item position.
             *
             * Scroll pushes all images
             * continuously through the orbit.
             */

            let t =

                index /
                count
                +
                scrollOffset;


            t =
                (
                    (
                        t % 1
                    )
                    +
                    1
                )
                %
                1;


            /*
             * Two complete turns.
             */

            const angle =

                t
                *
                Math.PI
                *
                2
                *
                CONFIG.turns
                -
                Math.PI / 2;


            /*
             * 3D circular orbit.
             */

            const x =

                CONFIG.radius
                *
                Math.cos(
                    angle
                );


            const z =

                CONFIG.radius
                *
                Math.sin(
                    angle
                );


            /*
             * Move from top -> bottom
             * while travelling around orbit.
             */

            const y =

                THREE.MathUtils.lerp(

                    CONFIG.verticalRange / 2,

                    -CONFIG.verticalRange / 2,

                    t

                );


            card.position.set(

                x,
                y,
                z

            );


            /*
             * Rotate card with spiral tangent.
             */

            card.rotation.set(

                0,

                -angle
                +
                Math.PI / 2,

                Math.sin(
                    angle
                ) * 0.06

            );


            /*
             * Depth opacity.
             */

            const depth =

                (
                    z +
                    CONFIG.radius
                )
                /
                (
                    CONFIG.radius *
                    2
                );


            card.material.opacity =

                THREE.MathUtils.lerp(

                    0.45,

                    1,

                    depth

                );

        }

    );

}


/* =====================================================
   HOVER
===================================================== */

function updateHover(
    delta
) {

    let hovered = null;


    if (
        pointerInside
    ) {

        raycaster.setFromCamera(

            pointer,

            camera

        );


        const intersections =

            raycaster.intersectObjects(

                cards,

                false

            );


        if (
            intersections.length
        ) {

            hovered =
                intersections[0].object;

        }

    }


    const speed =

        1 -
        Math.pow(
            0.001,
            delta
        );


    cards.forEach(
        (card) => {

            card.userData.targetScale =

                card === hovered
                    ? CONFIG.hoverScale
                    : 1;


            card.userData.currentScale +=

                (
                    card.userData.targetScale
                    -
                    card.userData.currentScale
                )
                *
                speed;


            const scale =
                card.userData.currentScale;


            card.scale.set(

                scale,
                scale,
                scale

            );

        }
    );


    document.body.style.cursor =

        hovered
            ? "pointer"
            : "";

}


/* =====================================================
   CAMERA PARALLAX
===================================================== */

function updateCamera() {

    camera.position.x =

        THREE.MathUtils.lerp(

            camera.position.x,

            cameraTargetX,

            0.04

        );


    camera.position.y =

        THREE.MathUtils.lerp(

            camera.position.y,

            cameraTargetY,

            0.04

        );


    camera.lookAt(

        0,
        0,
        0

    );

}


/* =====================================================
   CLOCK
===================================================== */

const clock =
    new THREE.Clock();


/* =====================================================
   RENDER LOOP
===================================================== */

function animate() {

    requestAnimationFrame(
        animate
    );


    const delta =

        Math.min(
            clock.getDelta(),
            0.05
        );


    updateOrbit();

    updateHover(
        delta
    );


    if (
        controls
    ) {

        controls.update();

    } else {

        updateCamera();

    }


    renderer.render(

        scene,

        camera

    );

}


animate();


/* =====================================================
   RESIZE
===================================================== */

window.addEventListener(

    "resize",

    () => {

        camera.aspect =

            window.innerWidth /
            window.innerHeight;


        camera.updateProjectionMatrix();


        renderer.setPixelRatio(

            Math.min(
                window.devicePixelRatio,
                2
            )

        );


        renderer.setSize(

            window.innerWidth,
            window.innerHeight

        );


        ScrollTrigger.refresh();

    }

);