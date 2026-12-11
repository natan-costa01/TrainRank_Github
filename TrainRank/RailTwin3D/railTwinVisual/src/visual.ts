
"use strict";

import powerbi from "powerbi-visuals-api";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";

import IVisual = powerbi.extensibility.visual.IVisual;
import IVisualHost = powerbi.extensibility.visual.IVisualHost;
import VisualConstructorOptions = powerbi.extensibility.visual.VisualConstructorOptions;
import VisualUpdateOptions = powerbi.extensibility.visual.VisualUpdateOptions;
import DataView = powerbi.DataView;
import DataViewValueColumn = powerbi.DataViewValueColumn;
import PrimitiveValue = powerbi.PrimitiveValue;
import ISelectionManager = powerbi.extensibility.ISelectionManager;
import ISelectionId = powerbi.extensibility.ISelectionId;

interface DadosVagao {
    idVagao: string;
    temperatura: number | null;
    disponibilidade: number | null;
    horas: number | null;
    quilometragem: number | null;
    falhas: number | null;
    energia: number | null;
    custo: number | null;
    dataReferencia: Date | string | number | null;
    status: string | null;
    ultimaManutencao: Date | string | number | null;
    proximaManutencao: Date | string | number | null;
}

export class Visual implements IVisual {

    private element: HTMLElement;
    private host: IVisualHost;
    private selectionManager: ISelectionManager;

    private scene: THREE.Scene;
    private camera: THREE.PerspectiveCamera;
    private renderer: THREE.WebGLRenderer | null = null;
    private controls: OrbitControls | null = null;

    private webglDisponivel: boolean = false;
    private erroWebGL: HTMLDivElement | null = null;
    private encerrado: boolean = false;
    private operacaoSelecaoId: number = 0;
    private ignorarProximoCallbackVazio: boolean = false;

    private composicao: THREE.Group;
    private vagoes: THREE.Group[] = [];

    // Seleção de objetos

    private raycaster = new THREE.Raycaster();
    private mouse = new THREE.Vector2();

    private objetoSelecionado: THREE.Object3D | null = null;

    private materiaisOriginais =
        new Map<THREE.MeshStandardMaterial, number>();
    private contornosSelecao: THREE.LineSegments[] = [];

    private inicioClique = new THREE.Vector2();

    private painel: HTMLDivElement;
    private informacoes: HTMLDivElement;

    private modoSelecao: string = "vagao";

    private abaAtiva: string | null = null;
    private botoesAbas = new Map<string, HTMLButtonElement>();
    private indicadoresAbas = new Map<string, HTMLSpanElement>();
    private listenersAbas = new Map<HTMLButtonElement, () => void>();

    private indicadores3D = new Map<
        string,
        {
            sprite: THREE.Sprite;
            textura: THREE.CanvasTexture;
            material: THREE.SpriteMaterial;
            corAtual: string;
            textoAtual: string;
        }
    >();

    private bloquearPropagacaoEvento = (evento: Event): void => {
        evento.stopPropagation();
    };

    private static readonly IDS_VAGOES_VALIDOS = new Set([
        "V001",
        "V002",
        "V003",
        "V004"
    ]);

    private dadosPorVagao = new Map<string, DadosVagao>();
    private selecaoIdsPorVagao = new Map<string, ISelectionId>();

    private readonly fmtDecimal2 = new Intl.NumberFormat("pt-BR", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    });

    private readonly fmtDecimal1 = new Intl.NumberFormat("pt-BR", {
        minimumFractionDigits: 1,
        maximumFractionDigits: 1
    });

    private readonly fmtInteiro = new Intl.NumberFormat("pt-BR", {
        maximumFractionDigits: 0
    });

    private readonly fmtPercentual = new Intl.NumberFormat("pt-BR", {
        style: "percent",
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    });

    private readonly fmtMoeda = new Intl.NumberFormat("pt-BR", {
        style: "currency",
        currency: "BRL"
    });

    constructor(options: VisualConstructorOptions) {

        this.element = options.element;
        this.host = options.host;
        this.selectionManager = this.host.createSelectionManager();
        this.selectionManager.registerOnSelectCallback((ids: ISelectionId[]) => {
            this.sincronizarSelecaoExterna(ids);
        });

        this.element.style.backgroundColor = "#121212";
        this.element.style.overflow = "hidden";
        this.element.style.position = "relative";

        // =========================================
        // CENA E CÂMERA
        // =========================================

        this.scene = new THREE.Scene();

        this.scene.background = new THREE.Color(
            0x121212
        );

        this.camera = new THREE.PerspectiveCamera(
            45, 1, 0.1, 1000
        );

        this.camera.position.set(14, 24, 116);

        // Renderizador

        try {

            this.renderer = new THREE.WebGLRenderer({
                antialias: true
            });

            this.webglDisponivel = true;

        } catch {

            this.renderer = null;
            this.webglDisponivel = false;
            this.exibirErroWebGL();
            return;
        }

        this.renderer.setPixelRatio(
            Math.min(window.devicePixelRatio || 1, 2)
        );

        this.renderer.domElement.style.display = "block";

        this.element.appendChild(
            this.renderer.domElement
        );

        // =========================================
        // CONTROLES DA CÂMERA
        // =========================================

        this.controls = new OrbitControls(
            this.camera,
            this.renderer.domElement
        );

        this.controls.enableRotate = true;
        this.controls.enableZoom = true;
        this.controls.enablePan = true;
        this.controls.enableDamping = false;

        this.controls.minDistance = 5;
        this.controls.maxDistance = 250;

        this.restaurarCamera();

        // =========================================
        // COMPOSIÇÃO FERROVIÁRIA
        // =========================================

        this.composicao = this.criarComposicao();

        this.criarIndicadoresStatus3D();

        this.scene.add(this.composicao);

        this.criarTrilhos();

        // =========================================
        // ILUMINAÇÃO
        // =========================================

        const ambiente = new THREE.AmbientLight(
            0xffffff, 1.1
        );

        this.scene.add(ambiente);

        const luzPrincipal = new THREE.DirectionalLight(
            0xffffff, 2.5
        );

        luzPrincipal.position.set(30, 40, 30);

        this.scene.add(luzPrincipal);

        const luzSecundaria = new THREE.DirectionalLight(
            0xffffff, 1
        );

        luzSecundaria.position.set(-30, 20, -30);

        this.scene.add(luzSecundaria);

        // Grade (intensidade visual reduzida)

        const grid = new THREE.GridHelper(
            140, 70, 0x2a2a2a, 0x1a1a1a
        );

        grid.position.y = -3.66;

        this.scene.add(grid);

        // Interface de seleção

        this.criarPainel();

        this.atualizarIndicadoresStatus();

        // Eventos do mouse

        this.renderer.domElement.addEventListener(
            "pointerdown",
            this.registrarClique
        );

        this.renderer.domElement.addEventListener(
            "pointerup",
            this.processarClique
        );

        this.controls.addEventListener(
            "change",
            this.renderizar
        );
    }

    // =========================================
    // GEOMETRIAS REUTILIZÁVEIS
    // =========================================

    private criarCaixa(
        largura: number,
        altura: number,
        profundidade: number,
        cor: number,
        x: number,
        y: number,
        z: number
    ): THREE.Mesh {

        const geometria = new THREE.BoxGeometry(
            largura,
            altura,
            profundidade
        );

        const material = new THREE.MeshStandardMaterial({
            color: cor,
            roughness: 0.45,
            metalness: 0.2
        });

        const objeto = new THREE.Mesh(
            geometria,
            material
        );

        objeto.position.set(x, y, z);

        return objeto;
    }

    private criarCilindro(
        raio: number,
        altura: number,
        cor: number,
        x: number,
        y: number,
        z: number
    ): THREE.Mesh {

        const geometria = new THREE.CylinderGeometry(
            raio,
            raio,
            altura,
            32
        );

        const material = new THREE.MeshStandardMaterial({
            color: cor,
            roughness: 0.5,
            metalness: 0.4
        });

        const objeto = new THREE.Mesh(
            geometria,
            material
        );

        objeto.position.set(x, y, z);

        return objeto;
    }

    // =========================================
    // CARROCERIA
    // =========================================

    private criarCarroceria(grupo: THREE.Group): void {

        const carroceria = this.criarCaixa(
            20, 3.5, 3,
            0xc0c5ca,
            0, 0, 0
        );

        carroceria.name = "Carroceria";

        carroceria.userData.id =
            grupo.userData.id + "-CAR";

        carroceria.userData.tipo = "Carroceria";

        grupo.add(carroceria);

        // Teto

        const teto = this.criarCaixa(
            19.8, 0.25, 2.9,
            0x90979e,
            0, 1.85, 0
        );

        teto.name = "Teto";

        teto.userData.id =
            grupo.userData.id + "-TETO";

        teto.userData.tipo = "Teto";

        grupo.add(teto);

        // Base inferior

        const base = this.criarCaixa(
            19.8, 0.35, 2.85,
            0x343a40,
            0, -1.9, 0
        );

        base.name = "Base inferior";

        base.userData.id =
            grupo.userData.id + "-BASE";

        base.userData.tipo = "Base inferior";

        grupo.add(base);
    }

    // =========================================
    // FAIXAS LATERAIS
    // =========================================

    private criarFaixas(grupo: THREE.Group): void {

        for (const lado of [-1, 1]) {

            const faixa = this.criarCaixa(
                20, 0.4, 0.035,
                0xc62828,
                0, -0.75, lado * 1.52
            );

            faixa.name = "Faixa lateral";

            faixa.userData.decorativo = true;

            grupo.add(faixa);
        }
    }

    // =========================================
    // CABINE
    // =========================================

    private criarCabine(grupo: THREE.Group): void {

        const cabine = new THREE.Group();

        cabine.name = "Cabine de condução";

        cabine.userData.id =
            grupo.userData.id + "-CAB";

        cabine.userData.tipo = "Cabine";

        cabine.add(
            this.criarCaixa(
                0.2, 3.35, 2.95,
                0x424950,
                10, 0, 0
            )
        );

        // Para-brisa

        cabine.add(
            this.criarCaixa(
                0.05, 1.25, 2.5,
                0x173344,
                10.13, 0.75, 0
            )
        );

        // Divisão central

        cabine.add(
            this.criarCaixa(
                0.07, 1.25, 0.07,
                0x343a40,
                10.17, 0.75, 0
            )
        );

        // Faixa frontal

        cabine.add(
            this.criarCaixa(
                0.05, 0.4, 2.95,
                0xc62828,
                10.13, -0.75, 0
            )
        );

        // Painel de identificação

        cabine.add(
            this.criarCaixa(
                0.05, 0.32, 1.4,
                0x101820,
                10.13, 1.48, 0
            )
        );

        grupo.add(cabine);
    }

    // =========================================
    // JANELAS
    // =========================================

    private criarJanelas(grupo: THREE.Group): void {

        const posicoes = [
            -8.6, -7.1,
            -3.8, -2.3,
            1.2, 2.7,
            6, 7.5, 9
        ];

        for (const lado of [-1, 1]) {

            for (let i = 0; i < posicoes.length; i++) {

                const x = posicoes[i];

                const janela = new THREE.Group();

                janela.name = "Janela lateral " + (i + 1);

                janela.userData.id =
                    grupo.userData.id +
                    "-J-" + lado + "-" + (i + 1);

                janela.userData.tipo = "Janela";

                // Moldura

                janela.add(
                    this.criarCaixa(
                        1.25, 1.12, 0.045,
                        0x303840,
                        x, 0.55, lado * 1.53
                    )
                );

                // Vidro

                janela.add(
                    this.criarCaixa(
                        1.13, 1, 0.05,
                        0x173344,
                        x, 0.55, lado * 1.56
                    )
                );

                grupo.add(janela);
            }
        }
    }

    // =========================================
    // PORTAS
    // =========================================

    private criarPortas(grupo: THREE.Group): void {

        const posicoes = [-5.4, -0.55, 4.35];

        for (const lado of [-1, 1]) {

            for (let i = 0; i < posicoes.length; i++) {

                const x = posicoes[i];

                const porta = new THREE.Group();

                porta.name = "Porta " + (i + 1);

                porta.userData.id =
                    grupo.userData.id +
                    "-P-" + lado + "-" + (i + 1);

                porta.userData.tipo = "Porta";

                // Estrutura

                porta.add(
                    this.criarCaixa(
                        1.5, 2.7, 0.065,
                        0x858e97,
                        x, -0.2, lado * 1.55
                    )
                );

                // Divisão central

                porta.add(
                    this.criarCaixa(
                        0.035, 2.7, 0.04,
                        0x303840,
                        x, -0.2, lado * 1.60
                    )
                );

                // Vidros

                for (const deslocamento of [-0.36, 0.36]) {

                    porta.add(
                        this.criarCaixa(
                            0.5, 0.95, 0.05,
                            0x173344,
                            x + deslocamento,
                            0.55,
                            lado * 1.61
                        )
                    );
                }

                // Faixa vermelha

                porta.add(
                    this.criarCaixa(
                        1.43, 0.4, 0.025,
                        0xc62828,
                        x, -0.75, lado * 1.61
                    )
                );

                grupo.add(porta);
            }
        }
    }

    // =========================================
    // FARÓIS
    // =========================================

    private criarFarois(grupo: THREE.Group): void {

        for (const lado of [-1, 1]) {

            const geometria = new THREE.CylinderGeometry(
                0.19, 0.19, 0.10, 24
            );

            const material = new THREE.MeshStandardMaterial({
                color: 0xfff4d6,
                emissive: 0xffe7a0,
                emissiveIntensity: 0.8
            });

            const farol = new THREE.Mesh(
                geometria,
                material
            );

            farol.rotation.z = Math.PI / 2;

            farol.position.set(
                10.18, -1.15, lado * 0.95
            );

            farol.name = "Farol frontal";

            farol.userData.id =
                grupo.userData.id + "-FAR-" + lado;

            farol.userData.tipo = "Farol";

            grupo.add(farol);
        }
    }

    // =========================================
    // RODAS E EIXOS
    // =========================================

    private criarRodas(
        grupo: THREE.Group,
        centroTruque: number,
        numeroTruque: number
    ): void {

        const posicoes = [
            centroTruque - 0.9,
            centroTruque + 0.9
        ];

        for (let i = 0; i < posicoes.length; i++) {

            const x = posicoes[i];

            const eixo = this.criarCilindro(
                0.13, 2.15, 0x777777,
                x, -2.65, 0
            );

            eixo.rotation.x = Math.PI / 2;

            eixo.name = "Eixo ferroviário";

            eixo.userData.id =
                grupo.userData.id +
                "-T" + numeroTruque +
                "-E" + (i + 1);

            eixo.userData.tipo = "Eixo";

            grupo.add(eixo);

            for (const lado of [-1, 1]) {

                const conjuntoRoda = new THREE.Group();

                conjuntoRoda.name = "Roda ferroviária";

                conjuntoRoda.userData.id =
                    grupo.userData.id +
                    "-T" + numeroTruque +
                    "-R" + (i + 1) +
                    "-" + lado;

                conjuntoRoda.userData.tipo = "Roda";

                // Roda

                const roda = this.criarCilindro(
                    0.48, 0.24, 0x363a3e,
                    x, -2.65, lado * 0.85
                );

                roda.rotation.x = Math.PI / 2;

                conjuntoRoda.add(roda);

                // Flange

                const flange = this.criarCilindro(
                    0.52, 0.055, 0x777d83,
                    x, -2.65, lado * 0.73
                );

                flange.rotation.x = Math.PI / 2;

                conjuntoRoda.add(flange);

                // Cubo central

                const cubo = this.criarCilindro(
                    0.19, 0.10, 0x8b9299,
                    x, -2.65, lado * 1.01
                );

                cubo.rotation.x = Math.PI / 2;

                conjuntoRoda.add(cubo);

                grupo.add(conjuntoRoda);
            }
        }
    }

    // =========================================
    // TRUQUES FERROVIÁRIOS
    // =========================================

    private criarTruques(grupo: THREE.Group): void {

        const posicoes = [-6.5, 6.5];

        for (let i = 0; i < posicoes.length; i++) {

            const x = posicoes[i];

            const truque = new THREE.Group();

            truque.name = "Truque " + (i + 1);

            truque.userData.id =
                grupo.userData.id +
                "-T" + (i + 1);

            truque.userData.tipo = "Truque ferroviário";

            // Estrutura central

            truque.add(
                this.criarCaixa(
                    2.8, 0.45, 1.25,
                    0x41474d,
                    x, -2.25, 0
                )
            );

            for (const lado of [-1, 1]) {

                truque.add(
                    this.criarCaixa(
                        2.7, 0.35, 0.18,
                        0x4d555d,
                        x, -2.35, lado * 1.1
                    )
                );

                // Suspensão

                for (const deslocamento of [-0.8, 0.8]) {

                    truque.add(
                        this.criarCilindro(
                            0.18, 0.35, 0x858b91,
                            x + deslocamento,
                            -2.05,
                            lado * 0.95
                        )
                    );
                }
            }

            grupo.add(truque);

            this.criarRodas(
                grupo,
                x,
                i + 1
            );
        }
    }

    // =========================================
    // EQUIPAMENTOS INFERIORES
    // =========================================

    private criarEquipamentos(grupo: THREE.Group): void {

        const eletrico = this.criarCaixa(
            2.8, 0.65, 2,
            0x50565c,
            -2.1, -2.3, 0
        );

        eletrico.name = "Equipamento elétrico";

        eletrico.userData.id =
            grupo.userData.id + "-ELE01";

        eletrico.userData.tipo = "Equipamento elétrico";

        grupo.add(eletrico);

        const auxiliar = this.criarCaixa(
            2.2, 0.55, 1.8,
            0x3d444a,
            1.2, -2.3, 0
        );

        auxiliar.name = "Equipamento auxiliar";

        auxiliar.userData.id =
            grupo.userData.id + "-AUX01";

        auxiliar.userData.tipo = "Equipamento auxiliar";

        grupo.add(auxiliar);

        const reservatorio = this.criarCilindro(
            0.3, 1.8, 0x737b83,
            3.5, -2.4, 0
        );

        reservatorio.rotation.z = Math.PI / 2;

        reservatorio.name = "Reservatório";

        reservatorio.userData.id =
            grupo.userData.id + "-RES01";

        reservatorio.userData.tipo = "Reservatório";

        grupo.add(reservatorio);
    }

    // =========================================
    // PASSAGEM ENTRE CARROS
    // =========================================

    private criarPassagem(
        grupo: THREE.Group,
        lado: number
    ): void {

        const passagem = this.criarCaixa(
            0.18, 2.45, 1.8,
            0x272c31,
            lado * 10.08,
            -0.05,
            0
        );

        passagem.name = "Passagem entre carros";

        passagem.userData.id =
            grupo.userData.id + "-PAS-" + lado;

        passagem.userData.tipo = "Passagem";

        grupo.add(passagem);

        for (const z of [-0.95, 0.95]) {

            grupo.add(
                this.criarCaixa(
                    0.22, 2.55, 0.12,
                    0x626970,
                    lado * 10.1,
                    -0.05,
                    z
                )
            );
        }
    }

    // =========================================
    // ENGATES
    // =========================================

    private criarEngate(
        x: number,
        id: string
    ): THREE.Group {

        const grupo = new THREE.Group();

        grupo.name = "Engate " + id;
        grupo.userData.id = id;
        grupo.userData.tipo = "Engate";

        const barra = this.criarCilindro(
            0.16, 1.25, 0x777d83,
            0, -1.8, 0
        );

        barra.rotation.z = Math.PI / 2;

        grupo.add(barra);

        grupo.add(
            this.criarCaixa(
                0.5, 0.4, 0.55,
                0x343a40,
                0, -1.8, 0
            )
        );

        grupo.add(
            this.criarCaixa(
                0.95, 2.35, 1.75,
                0x24282c,
                0, -0.05, 0
            )
        );

        // Sanfona

        for (let i = -0.4; i <= 0.41; i += 0.2) {

            grupo.add(
                this.criarCaixa(
                    0.06, 2.4, 1.8,
                    0x3d4247,
                    i, -0.05, 0
                )
            );
        }

        grupo.position.x = x;

        return grupo;
    }

    // =========================================
    // MONTAGEM DO VAGÃO
    // =========================================

    private criarVagao(
        id: string,
        possuiCabine: boolean
    ): THREE.Group {

        const grupo = new THREE.Group();

        grupo.name = "Vagão " + id;

        grupo.userData.id = id;
        grupo.userData.tipo = "Vagão";
        grupo.userData.possuiCabine = possuiCabine;

        this.criarCarroceria(grupo);
        this.criarFaixas(grupo);
        this.criarJanelas(grupo);
        this.criarPortas(grupo);
        this.criarTruques(grupo);
        this.criarEquipamentos(grupo);

        if (possuiCabine) {

            this.criarCabine(grupo);
            this.criarFarois(grupo);
            this.criarPassagem(grupo, -1);

        } else {

            this.criarPassagem(grupo, -1);
            this.criarPassagem(grupo, 1);
        }

        return grupo;
    }

    // =========================================
    // COMPOSIÇÃO COMPLETA
    // =========================================

    private criarComposicao(): THREE.Group {

        const grupo = new THREE.Group();

        grupo.name = "RailTwin 3D";

        grupo.userData.id = "TRAIN001";
        grupo.userData.tipo = "Composição";

        const quantidade = 4;
        const distancia = 21;

        const inicio =
            -((quantidade - 1) * distancia) / 2;

        for (let i = 0; i < quantidade; i++) {

            const id = "V00" + (i + 1);

            const possuiCabine =
                i === 0 || i === quantidade - 1;

            const vagao = this.criarVagao(
                id,
                possuiCabine
            );

            vagao.position.x =
                inicio + i * distancia;

            if (i === 0) {

                vagao.rotation.y = Math.PI;
            }

            grupo.add(vagao);

            this.vagoes.push(vagao);
        }

        for (let i = 0; i < quantidade - 1; i++) {

            const x =
                inicio +
                i * distancia +
                distancia / 2;

            grupo.add(
                this.criarEngate(
                    x,
                    "ENG00" + (i + 1)
                )
            );
        }

        return grupo;
    }

    // =========================================
    // TRILHOS
    // =========================================

    private criarTrilhos(): void {

        const grupo = new THREE.Group();

        grupo.name = "Infraestrutura ferroviária";

        const comprimento = 120;

        for (const lado of [-1, 1]) {

            grupo.add(
                this.criarCaixa(
                    comprimento, 0.12, 0.18,
                    0x949ba2,
                    0, -3.19, lado * 0.85
                )
            );

            grupo.add(
                this.criarCaixa(
                    comprimento, 0.17, 0.09,
                    0x626970,
                    0, -3.335, lado * 0.85
                )
            );

            grupo.add(
                this.criarCaixa(
                    comprimento, 0.06, 0.25,
                    0x555b60,
                    0, -3.45, lado * 0.85
                )
            );
        }

        // Dormentes

        for (
            let x = -59.5;
            x <= 59.5;
            x += 0.8
        ) {

            grupo.add(
                this.criarCaixa(
                    0.26, 0.17, 2.8,
                    0x77736d,
                    x, -3.565, 0
                )
            );
        }

        this.scene.add(grupo);
    }

    private restaurarCamera(): void {

        this.camera.position.set(14, 24, 116);

        if (this.controls) {
            this.controls.target.set(-16, -0.5, 0);
            this.controls.update();
        }
    }

    // =========================================
    // PAINEL DE INFORMAÇÕES
    // =========================================

    private criarPainel(): void {

        this.painel = document.createElement("div");

        Object.assign(this.painel.style, {

            position: "absolute",
            top: "14px",
            left: "14px",
            width: "268px",
            maxWidth: "calc(100% - 28px)",
            maxHeight: "calc(100% - 28px)",
            display: "flex",
            flexDirection: "column",
            background: "rgba(18, 18, 18, 0.94)",
            color: "#FFFFFF",
            border: "1px solid #2e2e2e",
            borderRadius: "10px",
            fontFamily: "Arial",
            fontSize: "12px",
            boxSizing: "border-box",
            overflow: "hidden",
            zIndex: "10"
        });

        this.painel.addEventListener("pointerdown", this.bloquearPropagacaoEvento);
        this.painel.addEventListener("pointerup", this.bloquearPropagacaoEvento);
        this.painel.addEventListener("wheel", this.bloquearPropagacaoEvento);

        // Cabeçalho fixo no topo (abas V001-V004 + título + modo)

        const cabecalhoFixo = document.createElement("div");

        Object.assign(cabecalhoFixo.style, {
            padding: "12px 12px 8px 12px",
            borderBottom: "1px solid #242424",
            flexShrink: "0"
        });

        const barraAbas = document.createElement("div");

        Object.assign(barraAbas.style, {
            display: "grid",
            gridTemplateColumns: "repeat(4, 1fr)",
            gap: "6px",
            marginBottom: "10px"
        });

        for (const idVagao of ["V001", "V002", "V003", "V004"]) {

            const botaoAba = document.createElement("button");

            botaoAba.type = "button";

            Object.assign(botaoAba.style, {
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: "5px",
                padding: "7px 4px",
                background: "#242424",
                color: "#FFFFFF",
                border: "1px solid #3a3a3a",
                borderRadius: "6px",
                fontWeight: "bold",
                fontSize: "11px",
                cursor: "pointer"
            });

            const pontoStatus = document.createElement("span");

            Object.assign(pontoStatus.style, {
                width: "8px",
                height: "8px",
                borderRadius: "50%",
                backgroundColor: "#808080",
                border: "1px solid rgba(0, 0, 0, 0.45)",
                flexShrink: "0"
            });

            const textoAba = document.createElement("span");
            textoAba.textContent = idVagao;

            botaoAba.appendChild(pontoStatus);
            botaoAba.appendChild(textoAba);

            const aoClicarAba = (): void => {
                this.selecionarVagaoPorId(idVagao);
            };

            botaoAba.addEventListener("click", aoClicarAba);

            this.botoesAbas.set(idVagao, botaoAba);
            this.indicadoresAbas.set(idVagao, pontoStatus);
            this.listenersAbas.set(botaoAba, aoClicarAba);

            barraAbas.appendChild(botaoAba);
        }

        cabecalhoFixo.appendChild(barraAbas);

        const linhaTitulo = document.createElement("div");

        Object.assign(linhaTitulo.style, {
            display: "flex",
            alignItems: "baseline",
            justifyContent: "space-between",
            marginBottom: "8px"
        });

        const titulo = document.createElement("div");

        titulo.textContent = "RAILTWIN 3D";

        Object.assign(titulo.style, {
            fontSize: "14px",
            fontWeight: "bold",
            color: "#FFCC00",
            letterSpacing: "0.5px"
        });

        const subtitulo = document.createElement("div");

        subtitulo.textContent = "TRAIN001";

        Object.assign(subtitulo.style, {
            fontSize: "10px",
            color: "#B3B3B3"
        });

        linhaTitulo.appendChild(titulo);
        linhaTitulo.appendChild(subtitulo);
        cabecalhoFixo.appendChild(linhaTitulo);

        const seletor = document.createElement("select");

        Object.assign(seletor.style, {
            width: "100%",
            padding: "6px 8px",
            background: "#242424",
            color: "#FFFFFF",
            border: "1px solid #3a3a3a",
            borderRadius: "5px",
            fontSize: "11px"
        });

        const opcaoVagao = document.createElement("option");

        opcaoVagao.value = "vagao";
        opcaoVagao.textContent = "Modo: Vagão completo";

        seletor.appendChild(opcaoVagao);

        const opcaoComponente =
            document.createElement("option");

        opcaoComponente.value = "componente";
        opcaoComponente.textContent = "Modo: Componente individual";

        seletor.appendChild(opcaoComponente);

        seletor.addEventListener("change", () => {

            this.modoSelecao = seletor.value;

            this.limparSelecao();
        });

        cabecalhoFixo.appendChild(seletor);
        this.painel.appendChild(cabecalhoFixo);

        // Corpo rolável com indicadores e informações técnicas

        this.informacoes = document.createElement("div");
        this.informacoes.className = "railtwin-scroll";

        Object.assign(this.informacoes.style, {
            flex: "1",
            overflowY: "auto",
            padding: "10px 12px",
            lineHeight: "1.45"
        });

        this.painel.appendChild(this.informacoes);

        // Rodapé compacto (botões + legenda + aviso)

        const rodape = document.createElement("div");

        Object.assign(rodape.style, {
            padding: "8px 12px 10px 12px",
            borderTop: "1px solid #242424",
            flexShrink: "0"
        });

        const barraBotoes = document.createElement("div");

        Object.assign(barraBotoes.style, {
            display: "grid",
            gridTemplateColumns: "1fr 1fr",
            gap: "6px"
        });

        const botao = document.createElement("button");

        botao.type = "button";
        botao.textContent = "Limpar seleção";

        Object.assign(botao.style, {
            padding: "7px 6px",
            background: "#FFCC00",
            color: "#121212",
            fontWeight: "bold",
            fontSize: "11px",
            border: "none",
            borderRadius: "5px",
            cursor: "pointer"
        });

        botao.addEventListener("click", () => {

            this.limparSelecao();
        });

        const botaoCamera = document.createElement("button");

        botaoCamera.type = "button";
        botaoCamera.textContent = "Restaurar câmera";

        Object.assign(botaoCamera.style, {
            padding: "7px 6px",
            background: "#242424",
            color: "#FFFFFF",
            fontSize: "11px",
            border: "1px solid #3a3a3a",
            borderRadius: "5px",
            cursor: "pointer"
        });

        botaoCamera.addEventListener("click", () => {

            this.restaurarCamera();

            this.renderizar();
        });

        barraBotoes.appendChild(botao);
        barraBotoes.appendChild(botaoCamera);
        rodape.appendChild(barraBotoes);

        // Legenda operacional compacta

        const legenda = document.createElement("div");

        Object.assign(legenda.style, {
            display: "grid",
            gridTemplateColumns: "1fr 1fr",
            gap: "4px 8px",
            marginTop: "8px",
            paddingTop: "8px",
            borderTop: "1px solid #242424",
            fontSize: "10px",
            color: "#B3B3B3"
        });

        const itensLegenda: Array<{ rotulo: string; cor: string }> = [
            { rotulo: "Operacional", cor: "#22C55E" },
            { rotulo: "Atenção", cor: "#FFCC00" },
            { rotulo: "Em manutenção", cor: "#EF4444" },
            { rotulo: "Sem dados", cor: "#808080" }
        ];

        for (const item of itensLegenda) {

            const linha = document.createElement("div");

            Object.assign(linha.style, {
                display: "flex",
                alignItems: "center",
                gap: "5px"
            });

            const cor = document.createElement("span");

            Object.assign(cor.style, {
                width: "8px",
                height: "8px",
                borderRadius: "50%",
                backgroundColor: item.cor,
                flexShrink: "0"
            });

            const texto = document.createElement("span");
            texto.textContent = item.rotulo;

            linha.appendChild(cor);
            linha.appendChild(texto);
            legenda.appendChild(linha);
        }

        rodape.appendChild(legenda);

        const aviso = document.createElement("div");

        aviso.textContent =
            "Dados fictícios. Disponibilidade indica utilização simulada (h/24h).";

        Object.assign(aviso.style, {
            marginTop: "6px",
            fontSize: "9.5px",
            lineHeight: "1.35",
            color: "#B3B3B3"
        });

        rodape.appendChild(aviso);
        this.painel.appendChild(rodape);

        this.element.appendChild(this.painel);

        this.atualizarPainel(null);
    }

    // =========================================
    // REGISTRAR POSIÇÃO INICIAL DO CLIQUE
    // =========================================

    private registrarClique = (
        evento: PointerEvent
    ): void => {

        if (this.encerrado || evento.button !== 0) {
            return;
        }

        this.inicioClique.set(
            evento.clientX,
            evento.clientY
        );
    };

    // =========================================
    // RAYCASTING
    // =========================================

    private processarClique = (
        evento: PointerEvent
    ): void => {

        if (this.encerrado || !this.renderer || evento.button !== 0) {
            return;
        }

        // Diferenciar clique de rotação da câmera

        const deslocamento = this.inicioClique.distanceTo(
            new THREE.Vector2(
                evento.clientX,
                evento.clientY
            )
        );

        if (deslocamento > 5) {

            return;
        }

        // Calcular posição relativa ao canvas

        const rect =
            this.renderer.domElement.getBoundingClientRect();

        if (rect.width === 0 || rect.height === 0) {
            return;
        }

        this.mouse.x =
            ((evento.clientX - rect.left) /
            rect.width) * 2 - 1;

        this.mouse.y =
            -((evento.clientY - rect.top) /
            rect.height) * 2 + 1;

        // Atualizar matrizes

        this.scene.updateMatrixWorld(true);
        this.camera.updateMatrixWorld(true);

        // Projetar raio

        this.raycaster.setFromCamera(
            this.mouse,
            this.camera
        );

        // Procurar objetos interceptados

        const intersecoes =
            this.raycaster.intersectObject(
                this.composicao,
                true
            );

        if (intersecoes.length === 0) {

            this.limparSelecao();

            return;
        }

        let selecionado: THREE.Object3D | null = null;

        // Buscar primeiro objeto válido

        for (const intersecao of intersecoes) {

            const objeto = intersecao.object;

            if (objeto.userData.decorativo) {

                continue;
            }

            selecionado = this.identificarObjeto(objeto);

            if (selecionado) {

                break;
            }
        }

        if (selecionado) {

            // Clicar novamente limpa a seleção

            if (selecionado === this.objetoSelecionado) {

                this.limparSelecao();

            } else {

                this.selecionarObjeto(selecionado);
            }

        } else {

            this.limparSelecao();
        }
    };

    // =========================================
    // IDENTIFICAR OBJETO OU VAGÃO
    // =========================================

    private identificarObjeto(
        objeto: THREE.Object3D
    ): THREE.Object3D | null {

        let atual: THREE.Object3D | null = objeto;

        while (atual && atual !== this.composicao) {

            // Seleção do vagão completo

            if (this.modoSelecao === "vagao") {

                if (atual.userData.tipo === "Vagão") {

                    return atual;
                }

                if (atual.userData.tipo === "Engate") {

                    return atual;
                }

            } else {

                // Seleção individual

                if (atual.userData.id) {

                    return atual;
                }
            }

            atual = atual.parent;
        }

        return null;
    }

    private selecionarVagaoPorId(
        idVagao: string
    ): void {

        const vagao = this.vagoes.find(
            (v) => v.userData.id === idVagao
        );

        if (!vagao) {
            return;
        }

        this.selecionarObjeto(vagao);
    }

    private atualizarEstiloAbas(): void {

        this.botoesAbas.forEach((botao, id) => {

            const ativa = id === this.abaAtiva;

            botao.style.background = ativa ? "#FFCC00" : "#242424";
            botao.style.color = ativa ? "#121212" : "#FFFFFF";
            botao.style.borderColor = ativa ? "#FFCC00" : "#3a3a3a";
        });
    }

    // =========================================
    // DESTACAR OBJETO SELECIONADO
    // =========================================

    private selecionarObjeto(
        objeto: THREE.Object3D,
        notificarPowerBI: boolean = true
    ): void {

        // Restaurar seleção anterior

        this.restaurarCores();

        this.objetoSelecionado = objeto;

        if (objeto.userData.tipo === "Vagão") {

            this.abaAtiva = String(objeto.userData.id ?? "") || null;

        } else if (objeto.userData.tipo === "Engate") {

            this.abaAtiva = null;

        } else {

            const vagaoAncestral = this.localizarVagao(objeto);

            this.abaAtiva =
                String(vagaoAncestral?.userData.id ?? "") || null;
        }

        this.atualizarEstiloAbas();

        objeto.traverse((filho) => {

            if (filho instanceof THREE.Mesh && !filho.userData.decorativo) {

                const arestas = new THREE.EdgesGeometry(filho.geometry, 35);
                const materialContorno = new THREE.LineBasicMaterial({
                    color: 0xffcc00
                });
                const contorno = new THREE.LineSegments(arestas, materialContorno);

                contorno.userData.decorativo = true;
                contorno.raycast = (): void => undefined;
                contorno.scale.setScalar(1.003);

                filho.add(contorno);
                this.contornosSelecao.push(contorno);
            }
        });

        this.atualizarPainel(objeto);

        this.renderizar();

        if (!notificarPowerBI) {
            return;
        }

        const operacaoAtual = ++this.operacaoSelecaoId;

        if (objeto.userData.tipo === "Engate") {

            if (this.selectionManager.hasSelection()) {
                this.ignorarProximoCallbackVazio = true;
                void this.selectionManager.clear().then(undefined, () => {
                    if (this.operacaoSelecaoId === operacaoAtual) {
                        this.ignorarProximoCallbackVazio = false;
                    }
                });
            }

            return;
        }

        const selectionId = this.abaAtiva
            ? this.selecaoIdsPorVagao.get(this.abaAtiva)
            : undefined;

        if (selectionId) {
            void this.selectionManager
                .select(selectionId, false)
                .then(undefined, () => undefined);
        } else if (this.selectionManager.hasSelection()) {
            this.ignorarProximoCallbackVazio = true;
            void this.selectionManager.clear().then(undefined, () => {
                if (this.operacaoSelecaoId === operacaoAtual) {
                    this.ignorarProximoCallbackVazio = false;
                }
            });
        }
    }

    // =========================================
    // RESTAURAR CORES
    // =========================================

    private restaurarCores(): void {

        for (const contorno of this.contornosSelecao) {
            contorno.parent?.remove(contorno);
            contorno.geometry.dispose();
            if (Array.isArray(contorno.material)) {
                contorno.material.forEach((m) => m.dispose());
            } else {
                contorno.material.dispose();
            }
        }

        this.contornosSelecao = [];

        this.materiaisOriginais.forEach(
            (cor, material) => {

                material.color.setHex(cor);
            }
        );

        this.materiaisOriginais.clear();
    }

    // =========================================
    // LIMPAR SELEÇÃO
    // =========================================

    private limparSelecao(
        notificarPowerBI: boolean = true
    ): void {

        this.restaurarCores();

        this.objetoSelecionado = null;

        this.abaAtiva = null;

        this.atualizarEstiloAbas();

        this.atualizarPainel(null);

        this.renderizar();

        if (notificarPowerBI) {
            this.operacaoSelecaoId++;
            if (this.selectionManager.hasSelection()) {
                void this.selectionManager.clear().then(undefined, () => undefined);
            }
        }
    }

    private sincronizarSelecaoExterna(
        ids: ISelectionId[]
    ): void {

        if (this.encerrado) {
            return;
        }

        if (!ids || ids.length === 0) {
            if (this.ignorarProximoCallbackVazio) {
                this.ignorarProximoCallbackVazio = false;
                return;
            }

            if (this.objetoSelecionado?.userData.tipo === "Engate") {
                return;
            }

            this.limparSelecao(false);
            return;
        }

        this.ignorarProximoCallbackVazio = false;

        const alvo = ids[0];
        let idVagaoEncontrado: string | null = null;

        this.selecaoIdsPorVagao.forEach((selectionId, idVagao) => {
            if (idVagaoEncontrado) {
                return;
            }

            const candidato = selectionId as { equals?: (outro: ISelectionId) => boolean };

            if (typeof candidato.equals === "function") {
                if (candidato.equals(alvo)) {
                    idVagaoEncontrado = idVagao;
                }
            } else if (JSON.stringify(selectionId) === JSON.stringify(alvo)) {
                idVagaoEncontrado = idVagao;
            }
        });

        if (!idVagaoEncontrado) {
            return;
        }

        if (
            this.abaAtiva === idVagaoEncontrado &&
            this.objetoSelecionado &&
            this.objetoSelecionado.userData.tipo !== "Vagão"
        ) {
            return;
        }

        const vagao = this.vagoes.find(
            (v) => v.userData.id === idVagaoEncontrado
        );

        if (vagao) {
            this.selecionarObjeto(vagao, false);
        }
    }

    // =========================================
    // IDENTIFICAR VAGÃO DO COMPONENTE
    // =========================================

    private localizarVagao(
        objeto: THREE.Object3D
    ): THREE.Object3D | null {

        let atual: THREE.Object3D | null = objeto;

        while (atual) {

            if (atual.userData.tipo === "Vagão") {

                return atual;
            }

            atual = atual.parent;
        }

        return null;
    }

    // =========================================
    // ADICIONAR INFORMAÇÃO AO PAINEL
    // =========================================

    private adicionarInformacao(
        titulo: string,
        valor: string
    ): void {

        const linha = document.createElement("div");

        const label = document.createElement("span");

        label.textContent = titulo + ": ";

        label.style.color = "#B3B3B3";

        const texto = document.createElement("strong");

        texto.textContent = valor;

        texto.style.color = "#FFFFFF";

        linha.appendChild(label);

        linha.appendChild(texto);

        this.informacoes.appendChild(linha);
    }

    private adicionarCardIndicador(
        grade: HTMLElement,
        titulo: string,
        valor: string
    ): void {

        const card = document.createElement("div");

        Object.assign(card.style, {
            background: "#242424",
            border: "1px solid #303030",
            borderRadius: "6px",
            padding: "6px 8px"
        });

        const label = document.createElement("div");
        label.textContent = titulo;
        Object.assign(label.style, {
            fontSize: "10px",
            color: "#B3B3B3",
            marginBottom: "2px"
        });

        const texto = document.createElement("div");
        texto.textContent = valor;
        Object.assign(texto.style, {
            fontSize: "12px",
            fontWeight: "bold",
            color: "#FFFFFF",
            wordBreak: "break-word"
        });

        card.appendChild(label);
        card.appendChild(texto);
        grade.appendChild(card);
    }

    private adicionarLinhaTecnica(
        container: HTMLElement,
        titulo: string,
        valor: string
    ): void {

        const linha = document.createElement("div");
        Object.assign(linha.style, {
            display: "flex",
            justifyContent: "space-between",
            gap: "8px",
            fontSize: "11px",
            padding: "2px 0"
        });

        const label = document.createElement("span");
        label.textContent = titulo;
        label.style.color = "#B3B3B3";

        const texto = document.createElement("strong");
        texto.textContent = valor;
        texto.style.color = "#FFFFFF";

        linha.appendChild(label);
        linha.appendChild(texto);
        container.appendChild(linha);
    }

    // =========================================
    // ATUALIZAR PAINEL
    // =========================================

    private atualizarPainel(
        objeto: THREE.Object3D | null
    ): void {

        this.informacoes.replaceChildren();

        if (!objeto) {

            const tituloVisao = document.createElement("div");
            tituloVisao.textContent = "Visão Geral da Composição";
            Object.assign(tituloVisao.style, {
                color: "#FFCC00",
                fontWeight: "bold",
                fontSize: "13px",
                marginBottom: "8px"
            });
            this.informacoes.appendChild(tituloVisao);

            const gradeGeral = document.createElement("div");
            Object.assign(gradeGeral.style, {
                display: "grid",
                gridTemplateColumns: "1fr 1fr",
                gap: "6px"
            });

            this.adicionarCardIndicador(gradeGeral, "Vagões", String(this.vagoes.length));
            this.adicionarCardIndicador(gradeGeral, "Com dados", `${this.dadosPorVagao.size} / ${this.vagoes.length}`);
            this.adicionarCardIndicador(gradeGeral, "Rodas", String(this.vagoes.length * 8));
            this.adicionarCardIndicador(gradeGeral, "Portas", String(this.vagoes.length * 6));

            this.informacoes.appendChild(gradeGeral);
            return;
        }

        const vagao = this.localizarVagao(objeto);
        const idVagao =
            objeto.userData.tipo === "Vagão"
                ? String(objeto.userData.id ?? "")
                : String(vagao?.userData.id ?? "");

        // Cabeçalho de destaque: Identificador + Status

        const cabecalho = document.createElement("div");
        Object.assign(cabecalho.style, {
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "8px",
            marginBottom: "8px"
        });

        const titulo = document.createElement("div");
        titulo.textContent = objeto.userData.id || objeto.name;
        Object.assign(titulo.style, {
            color: "#FFCC00",
            fontSize: "17px",
            fontWeight: "bold"
        });
        cabecalho.appendChild(titulo);

        if (objeto.userData.tipo !== "Engate" && idVagao) {

            const { texto: textoStatus, cor: corStatus } =
                this.obterStatusVisualVagao(idVagao.trim().toUpperCase());

            const pillStatus = document.createElement("span");
            Object.assign(pillStatus.style, {
                display: "inline-flex",
                alignItems: "center",
                gap: "5px",
                padding: "3px 8px",
                background: "#242424",
                border: `1px solid ${corStatus}`,
                borderRadius: "999px",
                fontSize: "10px",
                fontWeight: "bold",
                color: "#FFFFFF"
            });

            const dot = document.createElement("span");
            Object.assign(dot.style, {
                width: "7px",
                height: "7px",
                borderRadius: "50%",
                backgroundColor: corStatus
            });

            const spanTexto = document.createElement("span");
            spanTexto.textContent = textoStatus;

            pillStatus.appendChild(dot);
            pillStatus.appendChild(spanTexto);
            cabecalho.appendChild(pillStatus);
        }

        this.informacoes.appendChild(cabecalho);

        if (objeto.userData.tipo === "Engate") {

            const avisoEngate = document.createElement("div");
            avisoEngate.textContent =
                "Engates não possuem indicadores operacionais próprios.";
            Object.assign(avisoEngate.style, {
                background: "#242424",
                border: "1px solid #303030",
                borderRadius: "6px",
                padding: "8px",
                fontSize: "11px",
                color: "#B3B3B3"
            });
            this.informacoes.appendChild(avisoEngate);
            return;
        }

        const dados = this.dadosPorVagao.get(
            idVagao.trim().toUpperCase()
        );

        if (!dados) {

            const semDados = document.createElement("div");
            semDados.textContent = "Sem dados no período selecionado.";
            Object.assign(semDados.style, {
                background: "#242424",
                border: "1px solid #303030",
                borderRadius: "6px",
                padding: "8px",
                fontSize: "11px",
                color: "#B3B3B3",
                marginBottom: "8px"
            });
            this.informacoes.appendChild(semDados);

        } else {

            const grade = document.createElement("div");
            Object.assign(grade.style, {
                display: "grid",
                gridTemplateColumns: "1fr 1fr",
                gap: "6px",
                marginBottom: "8px"
            });

            this.adicionarCardIndicador(grade, "Temperatura", this.formatarNumero(dados.temperatura, this.fmtDecimal2, " °C"));
            this.adicionarCardIndicador(grade, "Disp. (sim.)", this.formatarNumero(dados.disponibilidade, this.fmtPercentual));
            this.adicionarCardIndicador(grade, "Horas Op.", this.formatarNumero(dados.horas, this.fmtDecimal1, " h"));
            this.adicionarCardIndicador(grade, "Quilometragem", this.formatarNumero(dados.quilometragem, this.fmtDecimal1, " km"));
            this.adicionarCardIndicador(grade, "Falhas", this.formatarNumero(dados.falhas, this.fmtInteiro));
            this.adicionarCardIndicador(grade, "Energia", this.formatarNumero(dados.energia, this.fmtDecimal2, " kWh"));
            this.adicionarCardIndicador(grade, "Custo Manut.", this.formatarNumero(dados.custo, this.fmtMoeda));
            this.adicionarCardIndicador(grade, "Última Data", this.formatarData(dados.dataReferencia));
            this.adicionarCardIndicador(grade, "Últ. Manut.", this.formatarData(dados.ultimaManutencao));
            this.adicionarCardIndicador(grade, "Próx. Manut.", this.formatarData(dados.proximaManutencao));

            this.informacoes.appendChild(grade);
        }

        // Seção expansível de Informações técnicas (geométricas)

        const detalhes = document.createElement("details");
        Object.assign(detalhes.style, {
            background: "#242424",
            border: "1px solid #303030",
            borderRadius: "6px",
            padding: "6px 8px"
        });

        const resumo = document.createElement("summary");
        resumo.textContent = "Informações técnicas";
        Object.assign(resumo.style, {
            cursor: "pointer",
            fontSize: "11px",
            fontWeight: "bold",
            color: "#B3B3B3"
        });
        detalhes.appendChild(resumo);

        const conteudoTecnico = document.createElement("div");
        conteudoTecnico.style.marginTop = "6px";

        if (objeto.userData.tipo !== "Vagão") {
            this.adicionarLinhaTecnica(conteudoTecnico, "Componente", objeto.name);
            this.adicionarLinhaTecnica(conteudoTecnico, "Tipo", objeto.userData.tipo || "Componente");
        }

        if (vagao) {
            this.adicionarLinhaTecnica(conteudoTecnico, "Vagão", String(vagao.userData.id ?? ""));
            this.adicionarLinhaTecnica(
                conteudoTecnico,
                "Classe",
                vagao.userData.possuiCabine ? "Carro de condução" : "Carro intermediário"
            );
            this.adicionarLinhaTecnica(conteudoTecnico, "Cabine", vagao.userData.possuiCabine ? "Sim" : "Não");
            this.adicionarLinhaTecnica(conteudoTecnico, "Comprimento", "20 m");
            this.adicionarLinhaTecnica(conteudoTecnico, "Portas / Rodas", "6 / 8");
            this.adicionarLinhaTecnica(conteudoTecnico, "Eixos / Truques", "4 / 2");
        }

        detalhes.appendChild(conteudoTecnico);
        this.informacoes.appendChild(detalhes);
    }

    // =========================================
    // PROCESSAMENTO DO DATAVIEW
    // =========================================

    private processarDataView(
        dataView?: DataView
    ): void {

        this.dadosPorVagao.clear();
        this.selecaoIdsPorVagao.clear();

        const categorical = dataView?.categorical;

        if (!categorical?.categories?.length) {
            return;
        }

        const categoriaVagao = categorical.categories.find(
            (cat) => cat.source?.roles?.["vagao"] === true
        );

        if (!categoriaVagao) {
            return;
        }

        const rolesConhecidos = [
            "temperatura",
            "disponibilidade",
            "horas",
            "quilometragem",
            "falhas",
            "energia",
            "custo",
            "dataReferencia",
            "status",
            "ultimaManutencao",
            "proximaManutencao"
        ];

        const colunasPorRole = new Map<string, DataViewValueColumn>();

        for (const coluna of categorical.values ?? []) {

            const roles = coluna.source?.roles;

            if (!roles) {
                continue;
            }

            for (const role of rolesConhecidos) {

                if (roles[role] === true && !colunasPorRole.has(role)) {
                    colunasPorRole.set(role, coluna);
                }
            }
        }

        for (let i = 0; i < categoriaVagao.values.length; i++) {

            const bruto = categoriaVagao.values[i];

            if (bruto === null || bruto === undefined) {
                continue;
            }

            const idVagao = String(bruto).trim().toUpperCase();

            if (!Visual.IDS_VAGOES_VALIDOS.has(idVagao)) {
                continue;
            }

            const selectionId = this.host
                .createSelectionIdBuilder()
                .withCategory(categoriaVagao, i)
                .createSelectionId();

            this.selecaoIdsPorVagao.set(idVagao, selectionId);

            this.dadosPorVagao.set(idVagao, {
                idVagao,
                temperatura: this.lerNumero(colunasPorRole.get("temperatura"), i),
                disponibilidade: this.lerNumero(colunasPorRole.get("disponibilidade"), i),
                horas: this.lerNumero(colunasPorRole.get("horas"), i),
                quilometragem: this.lerNumero(colunasPorRole.get("quilometragem"), i),
                falhas: this.lerNumero(colunasPorRole.get("falhas"), i),
                energia: this.lerNumero(colunasPorRole.get("energia"), i),
                custo: this.lerNumero(colunasPorRole.get("custo"), i),
                dataReferencia: this.lerData(colunasPorRole.get("dataReferencia"), i),
                status: this.lerTexto(colunasPorRole.get("status"), i),
                ultimaManutencao: this.lerData(colunasPorRole.get("ultimaManutencao"), i),
                proximaManutencao: this.lerData(colunasPorRole.get("proximaManutencao"), i)
            });
        }
    }

    private lerNumero(
        coluna: DataViewValueColumn | undefined,
        indice: number
    ): number | null {

        const valor: PrimitiveValue | undefined = coluna?.values?.[indice];

        if (valor === null || valor === undefined || typeof valor === "boolean") {
            return null;
        }

        const numero = typeof valor === "number" ? valor : Number(valor);

        return Number.isFinite(numero) ? numero : null;
    }

    private lerTexto(
        coluna: DataViewValueColumn | undefined,
        indice: number
    ): string | null {

        const valor: PrimitiveValue | undefined = coluna?.values?.[indice];

        if (valor === null || valor === undefined) {
            return null;
        }

        const texto = String(valor).trim();

        return texto.length > 0 ? texto : null;
    }

    private lerData(
        coluna: DataViewValueColumn | undefined,
        indice: number
    ): Date | string | number | null {

        const valor: PrimitiveValue | undefined = coluna?.values?.[indice];

        if (valor === null || valor === undefined || typeof valor === "boolean") {
            return null;
        }

        return valor;
    }

    private formatarNumero(
        valor: number | null,
        formatador: Intl.NumberFormat,
        sufixo: string = ""
    ): string {

        if (valor === null || valor === undefined || !Number.isFinite(valor)) {
            return "Sem dados";
        }

        return formatador.format(valor) + sufixo;
    }

    private formatarData(
        valor: Date | string | number | null
    ): string {

        if (valor === null || valor === undefined) {
            return "Sem dados";
        }

        if (valor instanceof Date) {

            if (Number.isNaN(valor.getTime())) {
                return "Sem dados";
            }

            const usarUtc =
                valor.getUTCHours() === 0 &&
                valor.getUTCMinutes() === 0 &&
                valor.getUTCSeconds() === 0;

            const dia = usarUtc ? valor.getUTCDate() : valor.getDate();
            const mes = (usarUtc ? valor.getUTCMonth() : valor.getMonth()) + 1;
            const ano = usarUtc ? valor.getUTCFullYear() : valor.getFullYear();

            return `${String(dia).padStart(2, "0")}/${String(mes).padStart(2, "0")}/${ano}`;
        }

        if (typeof valor === "string") {

            const match = valor.trim().match(/^(\d{4})-(\d{2})-(\d{2})/);

            if (match) {
                return `${match[3]}/${match[2]}/${match[1]}`;
            }

            const data = new Date(valor);

            if (!Number.isNaN(data.getTime())) {
                return this.formatarData(data);
            }

            return "Sem dados";
        }

        if (typeof valor === "number" && Number.isFinite(valor)) {

            const data = new Date(valor);

            return Number.isNaN(data.getTime()) ? "Sem dados" : this.formatarData(data);
        }

        return "Sem dados";
    }

    // =========================================
    // INDICADORES DE STATUS 3D E ABAS
    // =========================================

    private obterStatusVisualVagao(
        idVagao: string
    ): { texto: string; cor: string } {

        const dados = this.dadosPorVagao.get(idVagao);

        if (!dados || dados.status === null) {
            return { texto: "Sem dados", cor: "#808080" };
        }

        const textoOriginal = dados.status.trim().replace(/\s+/g, " ");
        const normalizado = textoOriginal.toLowerCase();

        if (normalizado === "operacional") {
            return { texto: textoOriginal, cor: "#22C55E" };
        }

        if (normalizado === "atenção" || normalizado === "atencao") {
            return { texto: textoOriginal, cor: "#FFCC00" };
        }

        if (normalizado === "em manutenção" || normalizado === "em manutencao") {
            return { texto: textoOriginal, cor: "#EF4444" };
        }

        return { texto: textoOriginal, cor: "#808080" };
    }

    private criarIndicadoresStatus3D(): void {

        for (const vagao of this.vagoes) {

            const idVagao = String(vagao.userData.id ?? "");

            if (!idVagao) {
                continue;
            }

            const canvas = document.createElement("canvas");
            canvas.width = 256;
            canvas.height = 96;

            const textura = new THREE.CanvasTexture(canvas);
            textura.needsUpdate = true;

            const material = new THREE.SpriteMaterial({
                map: textura,
                transparent: true,
                depthTest: false
            });

            const sprite = new THREE.Sprite(material);
            sprite.name = `Indicador ${idVagao}`;
            sprite.userData.decorativo = true;
            sprite.raycast = (): void => undefined;
            sprite.position.set(0, 3.6, 0);
            sprite.scale.set(6.4, 2.4, 1);

            vagao.add(sprite);

            this.indicadores3D.set(idVagao, {
                sprite,
                textura,
                material,
                corAtual: "",
                textoAtual: ""
            });

            this.desenharIndicadorStatus3D(idVagao, "Sem dados", "#808080");
        }
    }

    private desenharIndicadorStatus3D(
        idVagao: string,
        textoStatus: string,
        cor: string
    ): void {

        const item = this.indicadores3D.get(idVagao);

        if (!item) {
            return;
        }

        if (item.corAtual === cor && item.textoAtual === textoStatus) {
            return;
        }

        const canvas = item.textura.image as HTMLCanvasElement;
        const ctx = canvas.getContext("2d");

        if (!ctx) {
            return;
        }

        ctx.clearRect(0, 0, canvas.width, canvas.height);

        ctx.fillStyle = "rgba(18, 18, 18, 0.88)";
        ctx.strokeStyle = cor;
        ctx.lineWidth = 4;

        const r = 16;
        const x = 8;
        const y = 10;
        const w = canvas.width - 16;
        const h = canvas.height - 20;

        ctx.beginPath();
        ctx.moveTo(x + r, y);
        ctx.lineTo(x + w - r, y);
        ctx.quadraticCurveTo(x + w, y, x + w, y + r);
        ctx.lineTo(x + w, y + h - r);
        ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
        ctx.lineTo(x + r, y + h);
        ctx.quadraticCurveTo(x, y + h, x, y + h - r);
        ctx.lineTo(x, y + r);
        ctx.quadraticCurveTo(x, y, x + r, y);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(38, canvas.height / 2, 12, 0, Math.PI * 2);
        ctx.fillStyle = cor;
        ctx.fill();

        ctx.fillStyle = "#FFFFFF";
        ctx.font = "bold 34px Arial";
        ctx.textBaseline = "middle";
        ctx.textAlign = "left";
        ctx.fillText(idVagao, 62, canvas.height / 2 + 2);

        item.corAtual = cor;
        item.textoAtual = textoStatus;
        item.textura.needsUpdate = true;
    }

    private atualizarIndicadoresStatus(): void {

        for (const idVagao of ["V001", "V002", "V003", "V004"]) {

            const { texto, cor } = this.obterStatusVisualVagao(idVagao);

            const ponto = this.indicadoresAbas.get(idVagao);
            const botao = this.botoesAbas.get(idVagao);

            if (ponto) {
                ponto.style.backgroundColor = cor;
            }

            if (botao) {
                botao.title = `${idVagao}: ${texto}`;
            }

            this.desenharIndicadorStatus3D(idVagao, texto, cor);
        }
    }

    private exibirErroWebGL(): void {

        const container = document.createElement("div");

        Object.assign(container.style, {
            position: "absolute",
            inset: "0",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            padding: "24px",
            backgroundColor: "#121212",
            color: "#FFFFFF",
            fontFamily: "Arial",
            textAlign: "center",
            boxSizing: "border-box"
        });

        const caixa = document.createElement("div");

        Object.assign(caixa.style, {
            maxWidth: "420px",
            padding: "20px",
            backgroundColor: "#242424",
            border: "1px solid #EF4444",
            borderRadius: "10px"
        });

        const titulo = document.createElement("div");
        titulo.textContent = "RAILTWIN 3D";
        Object.assign(titulo.style, {
            fontSize: "18px",
            fontWeight: "bold",
            color: "#FFCC00",
            marginBottom: "8px"
        });

        const mensagem = document.createElement("div");
        mensagem.textContent =
            "Não foi possível inicializar a visualização tridimensional (WebGL indisponível neste ambiente).";
        Object.assign(mensagem.style, {
            fontSize: "13px",
            lineHeight: "1.5",
            color: "#FFFFFF"
        });

        caixa.appendChild(titulo);
        caixa.appendChild(mensagem);
        container.appendChild(caixa);
        this.element.appendChild(container);
        this.erroWebGL = container;
    }

    // =========================================
    // RENDERIZAÇÃO
    // =========================================

    private renderizar = (): void => {

        if (this.encerrado || !this.renderer) {
            return;
        }

        this.renderer.render(
            this.scene,
            this.camera
        );
    };

    // =========================================
    // ATUALIZAÇÃO DO POWER BI
    // =========================================

    public update(options: VisualUpdateOptions): void {

        if (this.encerrado) {
            return;
        }

        this.processarDataView(options.dataViews?.[0]);

        if (!this.webglDisponivel || !this.renderer) {
            return;
        }

        const largura = Math.max(
            1,
            options.viewport.width
        );

        const altura = Math.max(
            1,
            options.viewport.height
        );

        this.renderer.setSize(
            largura,
            altura
        );

        this.camera.aspect =
            largura / altura;

        this.camera.updateProjectionMatrix();

        this.atualizarIndicadoresStatus();

        this.atualizarPainel(this.objetoSelecionado);

        this.renderizar();
    }

    // =========================================
    // LIBERAR RECURSOS
    // =========================================

    public destroy(): void {

        this.encerrado = true;

        if (this.renderer) {

            this.renderer.domElement.removeEventListener(
                "pointerdown",
                this.registrarClique
            );

            this.renderer.domElement.removeEventListener(
                "pointerup",
                this.processarClique
            );
        }

        if (this.painel) {

            this.painel.removeEventListener(
                "pointerdown",
                this.bloquearPropagacaoEvento
            );

            this.painel.removeEventListener(
                "pointerup",
                this.bloquearPropagacaoEvento
            );

            this.painel.removeEventListener(
                "wheel",
                this.bloquearPropagacaoEvento
            );
        }

        this.listenersAbas.forEach((listener, botao) => {
            botao.removeEventListener("click", listener);
        });

        this.listenersAbas.clear();
        this.botoesAbas.clear();
        this.indicadoresAbas.clear();

        if (this.controls) {
            this.controls.removeEventListener(
                "change",
                this.renderizar
            );
            this.controls.dispose();
        }

        this.restaurarCores();

        this.indicadores3D.forEach((item) => {
            item.textura.dispose();
            item.material.dispose();
        });
        this.indicadores3D.clear();

        this.scene.traverse((objeto) => {

            if (
                objeto instanceof THREE.Mesh ||
                objeto instanceof THREE.LineSegments
            ) {

                objeto.geometry.dispose();

                if (Array.isArray(objeto.material)) {

                    objeto.material.forEach(
                        material => material.dispose()
                    );

                } else {

                    objeto.material.dispose();
                }
            }
        });

        if (this.renderer) {
            this.renderer.dispose();
            this.renderer.domElement.remove();
        }

        this.painel?.remove();
        this.erroWebGL?.remove();
    }
}
