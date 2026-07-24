
let container = document.getElementById('liquid_container');
// let container = document.getElementById('liquid_container');
        let width = window.innerWidth;
        let height = window.innerHeight;

        // 1. Setup Three.js Renderer & Scene
        const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
        renderer.setSize(width, height);
        renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        container.appendChild(renderer.domElement);

        const scene = new THREE.Scene();
        const sim_scene = new THREE.Scene();
        const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

        // 2. Ping-Pong Render Targets for Wave Simulation
        const options = {
            format: THREE.RGBAFormat,
            type: THREE.HalfFloatType,
            minFilter: THREE.LinearFilter,
            magFilter: THREE.LinearFilter,
            stencilBuffer: false,
            depthBuffer: false
        };

        let target_a = new THREE.WebGLRenderTarget(width / 2, height / 2, options);
        let target_b = new THREE.WebGLRenderTarget(width / 2, height / 2, options);

        // 3. Load Image Texture
        const texture_loader = new THREE.TextureLoader();
        const base_texture = texture_loader.load('https://cdn.prod.website-files.com/6a3d61e4143953dc017c5797/6a61cbbe8cffd3bec04440de_pexels-steve-29708309.jpg');

        // 4. Wave Simulation Shader
        const sim_material = new THREE.ShaderMaterial({
            uniforms: {
                u_buffer: { value: null },
                u_resolution: { value: new THREE.Vector2(width / 2, height / 2) },
                u_mouse: { value: new THREE.Vector4(0, 0, 0, 0) },
                u_delta: { value: 1.0 },
                u_frame: { value: 0 }
            },
            vertexShader: `
                varying vec2 v_uv;
                void main() {
                    v_uv = uv;
                    gl_Position = vec4(position, 1.0);
                }
            `,
            fragmentShader: `
                uniform sampler2D u_buffer;
                uniform vec2 u_resolution;
                uniform vec4 u_mouse;
                uniform float u_delta;
                uniform int u_frame;
                varying vec2 v_uv;

                void main() {
                    if (u_frame == 0) {
                        gl_FragColor = vec4(0.0);
                        return;
                    }

                    vec2 texel = 1.0 / u_resolution;
                    vec2 frag_coord = v_uv * u_resolution;

                    vec4 center = texture2D(u_buffer, v_uv);
                    float pressure = center.x;
                    float p_vel = center.y;

                    float p_right = texture2D(u_buffer, v_uv + vec2(texel.x, 0.0)).x;
                    float p_left  = texture2D(u_buffer, v_uv - vec2(texel.x, 0.0)).x;
                    float p_up    = texture2D(u_buffer, v_uv + vec2(0.0, texel.y)).x;
                    float p_down  = texture2D(u_buffer, v_uv - vec2(0.0, texel.y)).x;

                    // Boundary conditions
                    if (frag_coord.x <= 0.5) p_left = p_right;
                    if (frag_coord.x >= u_resolution.x - 0.5) p_right = p_left;
                    if (frag_coord.y <= 0.5) p_down = p_up;
                    if (frag_coord.y >= u_resolution.y - 0.5) p_up = p_down;

                    // Wave equation
                    p_vel += u_delta * (-2.0 * pressure + p_right + p_left) * 0.25;
                    p_vel += u_delta * (-2.0 * pressure + p_up + p_down) * 0.25;

                    pressure += u_delta * p_vel;

                    // Spring motion & damping
                    p_vel -= 0.005 * u_delta * pressure;
                    p_vel *= (1.0 - 0.002 * u_delta);
                    pressure *= 0.999;

                    // Mouse movement wave interaction
                    if (u_mouse.z > 0.0) {
                        float dist = distance(frag_coord, u_mouse.xy * 0.5);
                        if (dist <= 18.0) {
                            pressure += (1.0 - dist / 18.0) * 0.4;
                        }
                    }

                    vec2 grad = vec2(p_right - p_left, p_up - p_down) * 0.5;
                    gl_FragColor = vec4(pressure, p_vel, grad.x, grad.y);
                }
            `
        });

        // 5. Image Render Shader (Applies Liquid Distortion)
        const render_material = new THREE.ShaderMaterial({
            uniforms: {
                u_image: { value: base_texture },
                u_heightmap: { value: null }
            },
            vertexShader: `
                varying vec2 v_uv;
                void main() {
                    v_uv = uv;
                    gl_Position = vec4(position, 1.0);
                }
            `,
            fragmentShader: `
                uniform sampler2D u_image;
                uniform sampler2D u_heightmap;
                varying vec2 v_uv;

                void main() {
                    vec4 wave = texture2D(u_heightmap, v_uv);
                    vec2 displacement = wave.zw * 0.08;

                    // Distort image texture coords
                    vec4 color = texture2D(u_image, v_uv - displacement);

                    // Refractive highlight effect
                    float light = (wave.z + wave.w) * 0.35;
                    color.rgb += vec3(light);

                    gl_FragColor = color;
                }
            `
        });

        // 6. Geometry & Quad Mesh
        const plane = new THREE.PlaneGeometry(2, 2);
        const sim_mesh = new THREE.Mesh(plane, sim_material);
        sim_scene.add(sim_mesh);

        const render_mesh = new THREE.Mesh(plane, render_material);
        scene.add(render_mesh);

        // 7. Mouse Movement Interaction Trigger
        let mouse = new THREE.Vector4(0, 0, 0, 0);
        let mouse_stop_timer;

        function update_mouse_pos(e) {
            mouse.x = e.clientX;
            mouse.y = height - e.clientY;
        }

        // Trigger liquid wave directly on mouse move
        window.addEventListener('pointermove', (e) => {
            update_mouse_pos(e);
            mouse.z = 1.0; // Activate liquid ripple on move

            clearTimeout(mouse_stop_timer);
            mouse_stop_timer = setTimeout(() => {
                mouse.z = 0.0; // Fade ripple injection when mouse stops
            }, 30);
        });

        window.addEventListener('resize', () => {
            width = window.innerWidth;
            height = window.innerHeight;
            renderer.setSize(width, height);
            target_a.setSize(width / 2, height / 2);
            target_b.setSize(width / 2, height / 2);
            sim_material.uniforms.u_resolution.value.set(width / 2, height / 2);
        });

        // 8. Animation Loop
        let frame = 0;
        function animate() {
            requestAnimationFrame(animate);

            // Step A: Run Wave Simulation
            sim_material.uniforms.u_buffer.value = target_a.texture;
            sim_material.uniforms.u_mouse.value.copy(mouse);
            sim_material.uniforms.u_frame.value = frame;

            renderer.setRenderTarget(target_b);
            renderer.render(sim_scene, camera);

            // Step B: Render Distorted Image to Screen
            render_material.uniforms.u_heightmap.value = target_b.texture;
            renderer.setRenderTarget(null);
            renderer.render(scene, camera);

            // Swap Framebuffers
            let temp = target_a;
            target_a = target_b;
            target_b = temp;

            frame++;
        }

        animate();