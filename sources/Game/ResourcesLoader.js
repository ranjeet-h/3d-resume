import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js'
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js'
import * as THREE from 'three/webgpu'
import { Game } from './Game.js'

const RETRIES = 3
const RETRY_DELAY = 700

export class ResourcesLoader
{
    constructor()
    {
        this.game = Game.getInstance()
        this.loaders = new Map()
        this.cache = new Map()
        this.idle = false
        this.deferred = []
    }

    // Optional images (project and lab posters) wait until the game is ready so they don't compete with the files it needs to start
    releaseDeferred()
    {
        this.idle = true
        const queue = this.deferred
        this.deferred = []
        for(const run of queue)
            run()
    }

    getLoader(_type)
    {
        if(this.loaders.has(_type))
            return this.loaders.get(_type)

        let loader = null
        
        if(_type === 'texture')
        {
            loader = new THREE.TextureLoader()
        }
        else if(_type === 'textureKtx')
        {
            loader = new KTX2Loader()
            loader.setTranscoderPath('./basis/')
            loader.detectSupport(this.game.rendering.renderer)
        }
        else if(_type === 'draco')
        {
            loader = new DRACOLoader()
            loader.setDecoderPath('./draco/')
            loader.preload()
        }
        else if(_type === 'gltf')
        {
            const dracoLoader = this.getLoader('draco')

            const ktx2Loader = this.getLoader('textureKtx')
            
            loader = new GLTFLoader()
            loader.setDRACOLoader(dracoLoader)
            loader.setKTX2Loader(ktx2Loader)
        }

        this.loaders.set(_type, loader)

        return loader
    }

    // Loads an image texture. '.ktx' files use the KTX2 loader, anything else (png, webp, jpg) the regular texture loader
    loadImage(_path, _callback)
    {
        if(!this.idle)
        {
            this.deferred.push(() => this.loadImage(_path, _callback))
            return
        }

        const isKtx = /\.ktx2?$/.test(_path)
        const loader = this.getLoader(isKtx ? 'textureKtx' : 'texture')

        const attempt = (tries) =>
        {
            const url = tries === 0 ? _path : `${_path}${_path.includes('?') ? '&' : '?'}retry=${tries}`
            loader.load(
                url,
                (texture) =>
                {
                    if(!isKtx)
                    {
                        texture.colorSpace = THREE.SRGBColorSpace
                        texture.flipY = false
                        texture.magFilter = THREE.LinearFilter
                        texture.minFilter = THREE.LinearFilter
                        texture.generateMipmaps = false
                    }
                    _callback(texture)
                },
                undefined,
                () =>
                {
                    // Posters are optional: try again a few times, then give up quietly
                    if(tries < RETRIES)
                        window.setTimeout(() => attempt(tries + 1), RETRY_DELAY * (tries + 1))
                }
            )
        }
        attempt(0)
    }

    load(_files, _progressCallback = null)
    {
        return new Promise((resolve, reject) =>
        {
            let toLoad = _files.length
            const loadedResources = {}

            // Progress
            const progress = () =>
            {
                toLoad--

                if(typeof _progressCallback === 'function')
                    _progressCallback(toLoad, _files.length)
                
                if(toLoad === 0)
                    resolve(loadedResources)
            }

            // Save
            const save = (_file, _resource) =>
            {
                // Apply modifier
                if(typeof _file[3] !== 'undefined')
                    _file[3](_resource)
                    
                // Save in resources object
                loadedResources[_file[0]] = _resource

                // Save in cache
                this.cache.set(_file[1], _resource)
            }

            // Error
            const error = (_file) =>
            {
                console.log(`Resources > Couldn't load file ${_file[1]}`)
                reject(new Error(`Couldn't load ${_file[1]}`))
            }

            // Each file
            for(const _file of _files)
            {
                // In cache
                if(this.cache.has(_file[1]))
                {
                    // Save cached file directly in resources object
                    loadedResources[_file[0]] = this.cache.get(_file[1])

                    progress()
                }

                // Not in cache
                else
                {
                    const loader = this.getLoader(_file[2])

                    // A server hiccup (a 503 from the static host, a dropped connection) must not leave the game stuck,
                    // so each file is retried a few times with a growing delay before the whole load is given up
                    const attempt = (tries) =>
                    {
                        const url = tries === 0 ? _file[1] : `${_file[1]}${_file[1].includes('?') ? '&' : '?'}retry=${tries}`
                        loader.load(
                            url,
                            resource => {
                                save(_file, resource)
                                progress()
                            },
                            undefined,
                            () =>
                            {
                                if(tries < RETRIES)
                                    window.setTimeout(() => attempt(tries + 1), RETRY_DELAY * (tries + 1))
                                else
                                    error(_file)
                            }
                        )
                    }
                    attempt(0)
                }
            }
        })
    }
}